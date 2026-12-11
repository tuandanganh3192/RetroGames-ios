// FILE: src/jsGames/BattleMatch/BMTutorial.js
/**
 * BMTutorial — tutorial của Battle Match (bản sao Battle Match 3): popup UniversalTutorialPopup (prefab
 * universaltutorialpopup) + chữ gõ dần TeleTypeDialog, tutorial trong trận (MatchState0_Tutorial) và gợi ý token sau màn
 * 1-3, theo mã gốc decompiled/_global (dẫn Lớp.Hàm + RVA). Nạp sau BMLayout / BMPopups; BMArt, BMProfile chỉ đọc lúc gọi.
 *
 *   open(host, steps, o)   SignalManager.OpenUniversalTutorial 0x486B54 -> UniversalTutorialPopup.Init 0x28FB80: popup
 *                          tầng o.layer (mặc định 3) trên host (sảnh BMLobby hoặc màn trận BMBattleLayer: stage, input, hy,
 *                          hx, pushPopup), o.onClose(tut) khi popup đóng. Tầng gốc: trận 2, gợi ý token 3; sảnh (sau này)
 *                          Tut1_HomeToBattle / Tut3_FirstQuest_openPark 4, Tut35_levelup / Tut4_fourthmem / Tut5_fifthmem /
 *                          Tut5_1_optional_openTeamTab 3 (TutorialGiveFourthMember). Trả tut:
 *     tut.init(steps)      Init lại TẠI CHỖ (như MatchState0_Tutorial.OnMoveBlock): về bước đầu, bật lại vùng chạm.
 *     tut.setTimer(s)      SetTimer 0x29019C: s giây nữa tự sang bước (như chạm điểm sáng).
 *     tut.close()          ForceClose 0x29018C.   tut.isOpen(), tut.index (số bước đã mở), tut.cur (bước đang hiện).
 *   steps[i] = TutorialInstructionData (ctor 0x279938 nói + nextTutCountdown / 0x279974 nói + onClick / 0x27C940 có focus):
 *     text      chữ TMP, gõ 80 ký tự/giây; từ IN HOA in đậm (quyết định spec chung với Monster Catch).
 *     upper     khung thoại ở neo trên (-y của vị trí prefab), không thì neo dưới (vị trí prefab).
 *     focus     null = bước "nói": phủ tối cả màn (blackCover), chạm đâu cũng sang bước. Có = vùng sáng (focusPoint: ảnh
 *               lỗ sáng + 4 dải tối) đặt ở: cc.Node | {node, x, y} (lệch cục bộ của node) | {x, y} (px host.stage) |
 *               function(tut, step) trả một trong các dạng đó. Đọc SAU onStart như gốc (onStart đổi được step.focus).
 *     hand      showClickGuide: tay chỉ (FloatingUpDownEffect) cạnh vùng sáng.
 *     anywhere  allowTouchAnywhere: chạm ngoài vùng sáng cũng sang bước (OnBgOfFocusPointClicked 0x290154).
 *     pass      turnOffCollider: tắt vùng chạm của popup (box1 focusPoint, box2 nền) -> chạm rơi xuống thứ nằm dưới
 *               (bàn cờ, nút); sang bước thì bật lại.
 *     auto      nextTutCountdown (giây; <= 0 / bỏ trống = không — ctor có focus để mặc định 0): hết giờ tự sang bước
 *               (Update 0x2901A4).
 *     onStart(tut, step)  chạy lúc bước bắt đầu — CHỈ bước có focus (SetupNextTutInstruction 0x28FC74: bước nói return
 *               trước onStart, giữ y gốc).
 *     onClick(tut, step)  chạy khi bước kết thúc (chạm điểm sáng / chạm nền khi anywhere / chạm lớp tối / hết giờ), TRƯỚC
 *               khi sang bước sau; bước cuối xong thì popup đóng.
 *   stagePos(host, node, x, y)  toạ độ host.stage của điểm (x, y) cục bộ của node: tutorial sảnh chốt focus lúc dựng danh
 *                          sách như gốc (transform.position + lệch), vd. focus: stagePos(lobby, parks.readyNode(), 0, 0).
 *   TeleType(node, cps, o) TeleTypeDialog dùng riêng (o.boldCaps, o.manual).
 *   battleWanted()         MatchState1_Start: tutorial khi curLevelIndex == 0 && cờ 13 (Tut2_FirstBattle) chưa bật — BMMatch
 *                          xét levelIndex, đây trả !cờ 13 (BMBattlePopups.opts điền opts.tutorial).
 *   battle(e, layer)       hook opts.onTut của BMBattleLayer: sự kiện 'tut' của BMMatch -> popup tầng 2 (Tut2).
 *   tokenHint(done, host)  OnFinishReceivingReward 0x279620: tầng popup kết trận + 2 = 3, hai câu nói ở neo dưới, câu
 *                          cuối bấm = done() (ReturnHome); KHÔNG bật cờ 15 (người bật: Tut35 trong sảnh).
 *   FLAG                   GameEventFlag của các tutorial (12 .. 17).
 *
 * UniversalTutorialPopup (prefab, EssentialInit(false): hiện / gỡ tức thì, không hiệu ứng): dialogObj = "dialogBg (1)" (neo
 * dưới = localPosition prefab (89,6, -747,3), neo trên = (89,6, 747,3), cậu bé mặt Offer), focusPoint (BoxCollider box1 320 x
 * 299 = OnFocusPointClicked; con center: ảnh focusPoint x5 + BoxCollider box2 2811 x 3000 = OnBgOfFocusPointClicked; 4 dải
 * whiteBackground #00000075; clickGuide), blackCover (#00000075, BoxCollider 2400 x 2400 = OnBlackCoverClicked). Mỗi bước:
 * TeleTypeDialog.Init(chữ), dialogObj về neo, clickGuide.SetActive(showClickGuide); không focus -> focusPoint tắt,
 * blackCover bật; có focus -> focusPoint bật, blackCover tắt, onStart, focusPoint.position = focusPos (giữ z),
 * turnOffCollider -> tắt box1 + box2. Chạm khi chữ còn đang gõ vẫn sang bước luôn (gốc không gọi IsTeleTypeDone).
 * PopupBase: GameEvent 1001 (đổi tab) đóng popup — host sảnh lo (BMLobby.pushPopup).
 *
 * Tutorial trong trận (Tut2, MatchState0_Tutorial ctor 0x3847C0 / OnUpdate 0x384E44 / OnMoveBlock 0x3850A4, logic ở
 * BMMatch): ctor bật cờ 12, mở tầng 2 [1 nói "There's a missing monster! Catch it!", 2 "Match 3 or more tiles to start a
 * turn" vùng sáng ở mũi tên gợi ý, onStart <m__0> bật mũi tên, turnOffCollider]; match đầu -> Init tại chỗ [3 "Nice move!"
 * tự qua 1,1 s, 4 "By matking a match you've started a timer!" và 5 "you can keep matching until time runs out!" ở
 * timerPos = countdown.position + (extendedScreenWidth - 2,2 m, 0) (tính một lần ở ctor), chạm đâu cũng qua, 5 bấm =
 * <m__1> (còn nước: bật mũi tên ở gợi ý mới; hết nước: đóng popup, đồng hồ x1, cờ 13 chưa bật), 6 "Let try another move"
 * vùng sáng Vector3.zero rồi onStart <m__2> dời về mũi tên + SetTimer(2), turnOffCollider]; match thứ hai còn tutCount 0 ->
 * popup còn bật thì Init tại chỗ, không thì mở mới [7 "More time is added after each successful move!", 8 "These are the
 * basics, now keep matching!" bấm = <m__3> (tutCount 1, đồng hồ x0,4, cờ 13)]. Đồng hồ chậm x0,05 / x0,025 + ngưỡng 70% ở
 * BMMatch; chữ giữ y gốc (cả lỗi chính tả). Thanh giờ đầy, cờ ghi hồ sơ: BMBattleLayer; mũi tên / blackCover / inviCover:
 * BMBattleBoard.
 *
 * Phím back (không có trong bản gốc — BM3 không bắt phím back nào; theo Monster Catch: popup tutorial "không nhận back"):
 * popup tutorial nuốt phím back, không làm gì.
 * Không làm (không phải hình / luật): analytics 1HOME2BAT / TUT2_1STBATGUIDE (AnalyticPassTutorial, Firebase / Unity
 * Analytics gốc); TeleTypeDialog.Init không trả maxVisibleCharacters về 0 nên khung Init (nếu Update của nó đã chạy trước
 * trong khung) vẽ câu mới với số ký tự của câu trước (câu đầu: cả câu) — chớp một khung, ở đây câu mới bắt đầu trống.
 */
var BMTutorial = (function () {
    var L = BMLayout, B = BMPopups;
    var KEY = 'universaltutorialpopup';
    var SPEED = 80;                 // TeleTypeDialog.textSpeed (prefab UniversalTutorialPopup / contentText)
    var DT_MAX = 1 / 3;             // Time.maximumDeltaTime
    var LAYER = 3;                  // tầng mặc định (sảnh: 3 hoặc 4, xem đầu file)
    var BATTLE_LAYER = 2;           // MatchState0_Tutorial: UniversalTutorialPopupData(2, ...)
    var TOKEN_LAYER = 1 + 2;        // OnFinishReceivingReward: popupData.layerZPriority (TournamentGameoverPopup 1) + 2
    // GameEventFlag: Tut1_HomeToBattle 12, Tut2_FirstBattle 13, Tut3_FirstQuestComplete 14, Tut35_FirstLevelup 15,
    // Tut4_GiveFourthMember 16, Tut5_GiveFifthMember 17
    var FLAG = { TUT1: 12, TUT2: 13, TUT3: 14, TUT35: 15, TUT4: 16, TUT5: 17 };
    // fb0611d: lỗ sáng gốc 320 px (focusPoint 200 x5, vùng alpha < 0,5 ~64 px ảnh); tay chỉ ~ 120 x 145 px (handPointer2 x1,2
    // nghiêng 25 độ); 4 chỗ tay quanh điểm sáng [dấu x, dấu y] (gốc trên-phải); khung thoại frame_dialog_1 x(2,06, 1,58) ~
    // 900 x 300 + chân dung lấn trái DLG_PIC / trên DLG_TOP
    var HOLE = 320, HAND_W = 120, HAND_H = 145, HAND_WAYS = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
    // lỗ dài tut_bar (cùng ảnh lỗ, cột giữa kéo dãn: lỗ 126 x 22 px ảnh, lỗ tròn tut_hole 23 px): dài BAR_A lần lỗ tròn;
    // vùng sáng dài hơn BAR_MIN lần bề cao thì dùng lỗ dài (thanh giờ, nút dài) — elip từ lỗ tròn nhoè mờ hai đầu
    var BAR_FRAME = 'OfficialSpriteCollection2/tut_bar', BAR_A = 126 / 23, BAR_MIN = 1.8;
    var DLG_W = 900, DLG_H = 300, DLG_PIC = 60, DLG_TOP = 40;
    var TOKEN_TEXT = ['Hey, you got some monster tokens', "These are used to upgrade your team's monsters"];
    var LIFT_PAD = 14;              // fb0911 3c: khung thoại đáy cách mép trên banner (như BMBattleLayer BANNER_PAD)

    // ------------------------------------------------------------------ TeleTypeDialog
    /**
     * TeleTypeDialog (Start 0x274D38: delay = 1 / textSpeed; Init 0x274D4C: đặt chữ, totalVisibleCharacters =
     * textInfo.characterCount, visibleCount 0, countdown = delay; Update 0x274E00): mỗi khung countdown -= deltaTime, <= 0
     * thì countdown += delay và hiện THÊM MỘT ký tự (maxVisibleCharacters) — nhiều nhất một ký tự một khung (80 ký tự/giây
     * ở 60 khung = một ký tự mỗi khung); đủ thì gọi callback. characterCount đếm cả ký tự vô hình: dấu cách ở chỗ TMP ngắt
     * dòng và '\n' cũng tốn một nhịp gõ. TMP xếp dòng cho CẢ câu từ đầu nên chữ không nhảy dòng khi đang gõ: xếp dòng + tự
     * co cỡ (auto 33..40, bước 0,5 px) theo khung box2, đo bề ngang kiểu TMP (BMArt.tmpWidth, bảng xAdvance gốc); hiểu
     * <size=N%>, <uppercase>, <b>, <color=#..>, <sprite=N>, <br>. Mỗi đoạn cùng cỡ + kiểu trên một dòng là một nhãn neo trái
     * đúng chỗ của nó trong dòng đầy đủ.
     * o.boldCaps (thoại tutorial, quyết định spec chung với Monster Catch): từ IN HOA (>= 2 chữ cái, không chữ thường) in
     * đậm như <b>. Đậm kiểu TMP <b> trên NotoSans-Bold SDF (TMP_FontAsset gốc của BM: boldSpacing 7, boldStyle 0,75): mỗi
     * ký tự rộng x1,07 (nhãn kéo ngang), nét nở ~1 px (viền cùng màu); đoạn có màu riêng viền thêm màu chữ thoại.
     * node = node bố cục có tx + box2 (contentText); o.manual = không tự lên lịch (người gọi gọi tick(dt)).
     */
    function TeleType(node, cps, o) {
        var self = this, d = node && node._def;
        this.cps = cps || SPEED;
        this.delay = 1 / this.cps;
        this.boldCaps = !!(o && o.boldCaps);
        this.spec = (d && d.tx) || { f: 'NotoSans-Bold SDF', fs: 40, c: '#7e390dff', al: 5, auto: [33, 40] };
        this.box = (d && d.box2) || [520, 250, 4];
        if (node && node._txt) node._txt.setVisible(false);
        this.holder = new cc.Node();
        if (node) node.addChild(this.holder, 2);
        this.parts = [];
        this.total = 0;
        this.n = 0;
        this.cd = 0;
        this.text = '';
        this.onDone = null;
        if (!(o && o.manual)) this.holder.schedule(function (dt) { self.tick(dt); }, 0);
    }
    TeleType.BOLD_X = 1.07;         // boldSpacing 7: xAdvance x (1 + 7 / 100)
    TeleType.BOLD_OL = 0.1;         // BMArt.text ol: max(1, round(0,1 x cỡ x 0,25)) = 1 px ở cỡ 33..48
    TeleType.COLOR_OL = 0.15;       // viền màu chữ thoại quanh đoạn có màu riêng: 2 px ở cỡ 48
    TeleType.prototype = {
        /** Chuỗi TMP -> từ [{t, k (tỉ lệ cỡ), b (đậm), c (màu | null)} | {br: xuống dòng} | {sp: số sprite <sprite=N>, k}]. */
        _words: function (s) {
            var out = [], re = /<([^>]+)>/g, last = 0, k = 1, up = false, b = 0, c = null, cs = [], ks = [], m, caps = this.boldCaps;
            function push(txt) {
                var lines = txt.split('\n');
                for (var i = 0; i < lines.length; i++) {
                    if (i > 0) out.push({ br: true });
                    var ws = lines[i].split(' ');
                    for (var j = 0; j < ws.length; j++) {
                        if (!ws[j]) continue;
                        var t = up ? ws[j].toUpperCase() : ws[j], A = t.replace(/[^A-Za-z]/g, '');
                        out.push({ t: t, k: k, b: b > 0 || (caps && A.length >= 2 && A === A.toUpperCase()), c: c });
                    }
                }
            }
            s = String(s === undefined || s === null ? '' : s);
            while ((m = re.exec(s))) {
                push(s.substring(last, m.index));
                last = re.lastIndex;
                var tag = m[1].toLowerCase(), v;
                if ((v = /^size=(\d+(?:\.\d+)?)%$/.exec(tag))) { ks.push(k); k = parseFloat(v[1]) / 100; }
                else if (tag === '/size') k = ks.length ? ks.pop() : 1;
                else if ((v = /^sprite=(\d+)$/.exec(tag))) out.push({ sp: +v[1], k: k, t: '' });
                else if (tag === 'br') out.push({ br: true });
                else if (tag === 'uppercase') up = true;
                else if (tag === '/uppercase') up = false;
                else if (tag === 'b') b++;
                else if (tag === '/b') b = Math.max(0, b - 1);
                else if ((v = /^color=(#[0-9a-f]{6,8})$/.exec(tag))) { cs.push(c); c = v[1]; }
                else if (tag === '/color') c = cs.length ? cs.pop() : null;
            }
            push(s.substring(last));
            return out;
        },
        /** Tên ảnh của <sprite=N> (thứ tự spriteInfoList của TMP_SpriteAsset icon_gemText, như BMArt.text). */
        _spName: function (n) {
            var T = BMArt.TEXT_SPRITE;
            return T ? (T[n] || T[0]) : 'tsp/icon_gemText_' + n;
        },
        /** Sprite trong chữ ở cỡ f2: cao 1,1 f2 như BMArt.text, bề ngang theo tỉ lệ ảnh. */
        _spSize: function (f2) {
            var z = BMArt.size(this._spName(0)), h = f2 * 1.1;
            return { h: h, w: z.h > 0 ? z.w * h / z.h : h, sc: z.h > 0 ? h / z.h : 1 };
        },
        _spW: function (f2) { return this._spSize(f2).w + f2 * 0.08; },
        /** Viền (px) của đoạn: đậm 1 px cùng màu, đoạn có màu riêng viền màu chữ thoại. */
        _olW: function (q, fs) {
            var w = q.c ? TeleType.COLOR_OL : (q.b ? TeleType.BOLD_OL : 0);
            return w ? Math.max(1, Math.round(w * fs * 0.25)) : 0;
        },
        /** Bề ngang nhãn thật (để đặt vị trí vẽ); đoạn đậm kéo ngang x1,07, viền cộng hai bên. */
        _w: function (t, fs, q) {
            var w = BMArt.text({ t: t, f: this.spec.f, fs: fs, c: this.spec.c }, null)._w || 0;
            if (!q) return w;
            return w * (q.b ? TeleType.BOLD_X : 1) + 2 * this._olW(q, fs);
        },
        /** Bề ngang kiểu TMP (bảng xAdvance gốc): CHỈ để quyết định xuống dòng. Đậm: xAdvance x1,07 như TMP. */
        _tw: function (t, fs, b) { return BMArt.tmpWidth(t, this.spec.f, fs) * (b ? TeleType.BOLD_X : 1); },
        /** Cao dòng ở cỡ fs: đo một lần ở cỡ 40 rồi nhân (mỗi cỡ dựng thử là một atlas font). */
        _h: function (fs) {
            if (!this._h1) this._h1 = (BMArt.text({ t: 'A', f: this.spec.f, fs: 40, c: this.spec.c }, null)._h || 54.5) / 40;
            return this._h1 * fs;
        },
        /**
         * Xếp từ vào dòng với cỡ gốc fs, đo kiểu TMP: [{h, gap, parts: [{t, k, b, c}]}]; gap = ký tự vô hình mở đầu dòng
         * (dấu cách bị ngắt / '\n'). Vị trí vẽ tính sau theo nhãn thật.
         */
        _layout: function (words, fs, bw) {
            var lines = [], line = null, i, self = this;
            function newLine(gap) { line = { tw: 0, parts: [], gap: gap }; lines.push(line); }
            function same(a, w) { return a.sp === undefined && a.k === w.k && !!a.b === !!w.b && (a.c || null) === (w.c || null); }
            newLine(0);
            for (i = 0; i < words.length; i++) {
                var wd = words[i];
                if (wd.br) { newLine(1); continue; }
                var last = line.parts[line.parts.length - 1], f2 = fs * wd.k;
                if (last) {
                    // dấu cách trước từ đậm thuộc từ đó (đoạn mới bắt đầu bằng ' ') nên cũng rộng x1,07
                    var add = self._tw(' ', f2, wd.b) + (wd.sp !== undefined ? self._spW(f2) : self._tw(wd.t, f2, wd.b));
                    if (line.tw + add <= bw + 0.0001) {
                        if (wd.sp !== undefined) line.parts.push({ sp: wd.sp, t: '', k: wd.k, pre: true });
                        else if (same(last, wd)) last.t += ' ' + wd.t;
                        else line.parts.push({ t: ' ' + wd.t, k: wd.k, b: wd.b, c: wd.c });
                        line.tw += add;
                        continue;
                    }
                    newLine(1);
                }
                line.parts.push(wd.sp !== undefined ? { sp: wd.sp, t: '', k: wd.k } : { t: wd.t, k: wd.k, b: wd.b, c: wd.c });
                line.tw = wd.sp !== undefined ? self._spW(f2) : self._tw(wd.t, f2, wd.b);
            }
            for (i = 0; i < lines.length; i++) {
                var h = this._h(fs);
                for (var j = 0; j < lines[i].parts.length; j++) h = Math.max(h, this._h(fs * lines[i].parts[j].k));
                lines[i].h = h;
            }
            return lines;
        },
        /** TeleTypeDialog.Init: câu mới, gõ lại từ đầu (countdown = delay); cb() một lần khi gõ xong (hoặc finish). */
        set: function (s, cb) {
            var sp = this.spec, bw = this.box[0], bh = this.box[1], fs = sp.fs || 40;
            var min = sp.auto ? sp.auto[0] : fs, words = this._words(s), lines, tot, i, j;
            this.text = String(s === undefined || s === null ? '' : s);
            for (;;) {
                lines = this._layout(words, fs, bw);
                tot = 0;
                for (i = 0; i < lines.length; i++) tot += lines[i].h;
                if (tot <= bh + 0.01 || fs <= min) break;
                fs = Math.max(min, fs - 0.5);     // TMP tự co theo bước 0,05 đơn vị cỡ = 0,5 px
            }
            this.fs = fs;
            this.lines = lines.length;
            this.holder.removeAllChildren(true);
            this.parts = [];
            this.total = 0;
            // canh dọc như BMArt.text: al / 4 = 0 trên, 1 giữa (khối dòng giữa box2), 2 dưới
            var ha = (sp.al || 0) % 4, va = Math.floor((sp.al || 0) / 4);
            var y = va === 0 ? bh / 2 : (va === 2 ? -bh / 2 + tot : tot / 2);
            for (i = 0; i < lines.length; i++) {
                var ln = lines[i], lx = 0;
                this.total += ln.gap;
                for (j = 0; j < ln.parts.length; j++) {
                    var q = ln.parts[j], fq = fs * q.k;
                    if (q.sp !== undefined) {
                        if (q.pre) lx += this._w(' ', fq);
                        q.x = lx;
                        q.w = this._spW(fq);
                    } else {
                        q.x = lx;
                        q.w = this._w(q.t, fq, q);
                    }
                    lx += q.w;
                }
                ln.w = lx;
                var x0 = ha === 1 ? -ln.w / 2 : (ha === 2 ? bw / 2 - ln.w : -bw / 2);
                var cy = y - ln.h / 2;
                y -= ln.h;
                for (j = 0; j < ln.parts.length; j++) {
                    var pt = ln.parts[j], f2 = fs * pt.k, ph = this._h(f2);
                    if (pt.sp !== undefined) {
                        var ss = this._spSize(f2), ic = BMArt.sprite(this._spName(pt.sp));
                        ic.setScale(ss.sc);
                        ic.setAnchorPoint(0, 0.5);
                        ic.setPosition(x0 + pt.x, cy + f2 * 0.05);
                        ic.setVisible(false);
                        this.holder.addChild(ic, 0);
                        if (pt.pre) this.total += 1;      // dấu cách trước sprite
                        this.parts.push({ sp: ic, at: this.total, ln: i });
                        this.total += 1;
                        continue;
                    }
                    var col = pt.c || sp.c, ow = this._olW(pt, f2), lb;
                    lb = BMArt.text({ t: '', f: sp.f, fs: f2, c: col, al: 0,
                                      ol: ow ? [pt.c ? TeleType.COLOR_OL : TeleType.BOLD_OL, sp.c] : undefined },
                                    [pt.w + 8, ph, 3]);
                    if (pt.b) lb.setScaleX(TeleType.BOLD_X);
                    lb.setPosition(x0 + pt.x + ow, cy);
                    this.holder.addChild(lb, 0);
                    this.parts.push({ t: pt.t, at: this.total, lb: lb, k: 0, b: !!pt.b, ln: i });
                    this.total += pt.t.length;
                }
            }
            this.n = 0;
            this.cd = this.delay;
            this.onDone = cb || null;
        },
        done: function () { return this.n >= this.total; },
        /** IsTeleTypeDone(true): hiện hết ngay, gọi callback của câu nếu chưa gọi. */
        finish: function () { this.n = this.total; this._draw(); this._fire(); },
        _fire: function () { var f = this.onDone; this.onDone = null; if (f) f(); },
        /** Update 0x274E00: tối đa một ký tự mỗi khung. */
        tick: function (dt) {
            if (this.n >= this.total) return;
            this.cd -= Math.min(dt, DT_MAX);
            if (this.cd > 0) return;
            this.cd += this.delay;
            this.n++;
            this._draw();
            if (this.n >= this.total) this._fire();
        },
        /** maxVisibleCharacters = n. */
        _draw: function () {
            for (var i = 0; i < this.parts.length; i++) {
                var r = this.parts[i];
                if (r.sp) { r.sp.setVisible(this.n > r.at); continue; }
                var k = Math.max(0, Math.min(r.t.length, this.n - r.at));
                if (k === r.k) continue;
                r.k = k;
                r.lb.setText(r.t.substring(0, k));
            }
        },
        /** Chữ đang hiện (đoạn đã gõ tới, ghép lại; để soát). */
        shown: function () {
            var s = '';
            for (var i = 0; i < this.parts.length; i++) if (!this.parts[i].sp) s += this.parts[i].t.substring(0, this.parts[i].k);
            return s;
        },
        /** Chữ đầy đủ từng dòng đã xếp (để soát xuống dòng). */
        lineTexts: function () {
            var out = [];
            for (var i = 0; i < this.parts.length; i++) {
                var r = this.parts[i];
                while (out.length <= r.ln) out.push('');
                if (!r.sp) out[r.ln] += r.t;
            }
            return out;
        }
    };

    // ------------------------------------------------------------------ toạ độ
    function isNode(n) { return !!(n && typeof n.convertToWorldSpace === 'function'); }
    /** Điểm (x, y) cục bộ của node -> toạ độ host.stage. */
    function stagePos(host, node, x, y) {
        var w = node.convertToWorldSpace(cc.p(x || 0, y || 0));
        return host.stage.convertToNodeSpace(w);
    }

    // ------------------------------------------------------------------ UniversalTutorialPopup
    /** Popup tutorial (xem đầu file). */
    function Tut(host, steps, o) {
        o = o || {};
        var self = this;
        this.host = host;
        var p = this.popup = B.open(host, KEY, { layer: o.layer === undefined ? LAYER : o.layer, effect: false });
        this.dlg = p.find('dialogBg (1)');
        this.focusN = p.find('focusPoint');
        this.bgN = L.find(this.focusN, 'center');
        this.hand = L.find(this.focusN, 'clickGuide');
        this.cover = p.find('blackCover');
        // fb0611d: lỗ sáng là MỘT hình (tut_hole, tools/bm_layout.py) phóng theo vùng cần sáng (step.hole [w, h] px, mặc định
        // HOLE x HOLE như gốc); tay chỉ né khung thoại + vật trong step.avoid (vd ghim mặt trên đảo Route)
        this.holeV = this.bgN ? this.bgN._vis : null;
        this.holeS = this.holeV ? [this.holeV.getScaleX(), this.holeV.getScaleY()] : [1, 1];
        this.holeB = null;
        if (this.holeV && BMArt.size(BAR_FRAME).w > 0) {
            var hb = this.holeB = BMArt.sprite(BAR_FRAME);
            // cùng màu / độ mờ lớp tối của lỗ tròn (def col #ffffff75 của focusPoint/center)
            BMArt.tint(hb, (this.bgN._def && this.bgN._def.col) || '#ffffff75');
            hb.setVisible(false);
            this.bgN.addChild(hb, this.holeV.getLocalZOrder());
            L.restamp(hb);
        }
        if (this.hand) {
            var hv = this.hand._vis;
            this.handDef = { x: this.hand.getPositionX(), y: this.hand.getPositionY(), r: this.hand.getRotation(),
                             sx: hv ? hv.getScaleX() : 1, sy: hv ? hv.getScaleY() : 1 };
        }
        // Init lần đầu (isInited): lowerLPos = localPosition prefab của dialogObj, upperLPos = (x, -y, z)
        var dp = (this.dlg._def && this.dlg._def.p) || [this.dlg.getPositionX(), this.dlg.getPositionY()];
        this.lowPos = [dp[0], dp[1]];
        this.upPos = [dp[0], -dp[1]];
        this.tt = new TeleType(L.find(this.dlg, 'contentText'), SPEED, { boldCaps: true });
        this.coll = true;           // box1 + box2 đang bật (tầng chạm của popup đang trong host.input)
        this.steps = [];
        this.index = 0;
        this.cur = null;
        this.cd = -1;
        this.onClose = o.onClose || null;
        // nền (box2) đăng ký TRƯỚC điểm sáng (box1, z -0,87 nằm trước): nút đăng ký sau được ưu tiên khi chạm trùng
        p.on(this.bgN, function () { self._bg(); });
        p.on(this.focusN, function () { self._advance(true); });
        p.on(this.cover, function () { self._advance(false); });
        p.onBack = function () {};
        p.node.schedule(function (dt) { self._update(dt); }, 0);
        B.whenClosed(p, function () {
            self.cd = -1;
            if (self.onClose) self.onClose(self);
        });
        this.init(steps);
    }
    Tut.prototype = {
        isOpen: function () { return !this.popup.closed; },
        /** Init 0x28FB80 (gọi lại được trên popup đang mở): curIndex 0, box1 + box2 bật, SetupNextTutInstruction. */
        init: function (steps) {
            if (this.popup.closed) return this;
            this.steps = steps || [];
            this.index = 0;
            this._coll(true);
            this._next();
            return this;
        },
        setTimer: function (s) { this.cd = s; },
        close: function () { if (!this.popup.closed) this.popup.close(); },
        /** box1 / box2 (Collider.enabled): tắt = rút tầng chạm của popup khỏi host.input, chạm rơi xuống tầng dưới. */
        _coll: function (on) {
            if (this.coll === on || this.popup.closed) return;
            this.coll = on;
            var p = this.popup, inp = this.host.input;
            if (on) inp.push(p.scope, p.z);
            else inp.pop(p.scope);
        },
        /** Toạ độ cục bộ của popup (= cha của focusPoint) cho focus. */
        _local: function (f, s) {
            if (typeof f === 'function') f = f(this, s);
            var w;
            if (isNode(f)) w = f.convertToWorldSpace(cc.p(0, 0));
            else if (f && isNode(f.node)) w = f.node.convertToWorldSpace(cc.p(f.x || 0, f.y || 0));
            else w = this.host.stage.convertToWorldSpace(cc.p(f && f.x || 0, f && f.y || 0));
            return this.popup.node.convertToNodeSpace(w);
        },
        /**
         * fb0911 3c (soát máy v51: hộp thoại "Hey, you got some monster tokens" cuối màn nằm đáy, banner che chân dung + đáy
         * hộp): khung thoại vị trí DƯỚI trên màn trận có banner (host.bannerPx > 0, BMBattleLayer) nâng sao cho mép dưới hình
         * thấp nhất (khung thoại / khung chân dung) cách mép trên banner LIFT_PAD; không banner / sảnh: y prefab như gốc.
         * _update đặt lại khi banner đổi cao lúc thoại đang mở.
         */
        _lowY: function () {
            var h = this.host, y = this.lowPos[1], d = this.dlg;
            this._bpx = h ? h.bannerPx || 0 : 0;
            if (!h || !(h.bannerPx > 0) || !h.stage || !(h.hy > 0) || !d.getParent()) return y;
            var lo = 0, b = d._vis && d._vis.getBoundingBox ? d._vis.getBoundingBox() : null, pf = L.find(d, 'picFrame');
            if (b) lo = b.y;
            if (pf && pf._vis && pf._vis.getBoundingBox) {
                var pb = pf._vis.getBoundingBox();
                lo = Math.min(lo, pf.getPositionY() + pb.y * pf.getScaleY());
            }
            var par = d.getParent(), st = h.stage;
            var bot = st.convertToNodeSpace(par.convertToWorldSpace(cc.p(0, y + lo * d.getScaleY()))).y;
            var need = -h.hy + h.bannerPx + LIFT_PAD - bot;
            if (!(need > 0.5)) return y;
            var a = par.convertToNodeSpace(st.convertToWorldSpace(cc.p(0, 0)));
            var c = par.convertToNodeSpace(st.convertToWorldSpace(cc.p(0, need)));
            return y + (c.y - a.y);
        },
        /** SetupNextTutInstruction 0x28FC74 (thân này chép lại y hệt trong cả ba hàm chạm và Update). */
        _next: function () {
            var p = this.popup;
            if (p.closed) return;
            if (this.index >= this.steps.length) { p.close(); return; }
            var s = this.cur = this.steps[this.index++];
            this.cd = s.auto === undefined || s.auto === null ? -1 : s.auto;
            this.tt.set(s.text || '');
            var pos = s.upper ? this.upPos : this.lowPos;
            this.dlg.setPosition(pos[0], s.upper ? pos[1] : this._lowY());
            if (this.hand) this.hand.setVisible(!!s.hand);
            if (s.focus === undefined || s.focus === null) {
                this.focusN.setVisible(false);
                this.cover.setVisible(true);
                return;
            }
            this.focusN.setVisible(true);
            this.cover.setVisible(false);
            if (s.onStart) s.onStart(this, s);
            if (p.closed || this.cur !== s) return;
            var lp = this._local(s.focus, s);
            this.focusN.setPosition(lp.x, lp.y);
            this._holeSize(s.hole);
            if (this.hand && s.hand) this._handPlace(s);
            if (s.pass) this._coll(false);
        },
        /** Lỗ sáng w x h px (mép mềm như ảnh gốc): tròn / elip (tut_hole), dài hơn BAR_MIN lần thì viên thuốc (tut_bar); không có = HOLE x HOLE (cỡ gốc). */
        _holeSize: function (h) {
            if (!this.holeV) return;
            var w = h ? h[0] : HOLE, hh = h ? h[1] : HOLE, bar = !!this.holeB && w > hh * BAR_MIN;
            this.holeV.setVisible(!bar);
            if (this.holeB) this.holeB.setVisible(bar);
            if (bar) this.holeB.setScale(this.holeS[0] * w / (HOLE * BAR_A), this.holeS[1] * hh / HOLE);
            else this.holeV.setScale(this.holeS[0] * w / HOLE, this.holeS[1] * hh / HOLE);
        },
        /**
         * Tay chỉ: chỗ gốc (trên-phải điểm sáng, ngón chỉ xuống); đè khung thoại / vật trong step.avoid ({node, w, h}) hoặc
         * ló mép màn thì lật sang dưới-phải (ngón chỉ lên), dưới-trái, trên-trái — lấy chỗ đầu tiên trống.
         */
        _handPlace: function (s) {
            var H = this.handDef, n = this.hand, v = n._vis, self = this, i;
            if (!H) return;
            // FloatingUpDownEffect chạy moveBy tương đối: giữ phần nhún hiện tại, đổi gốc (_fy của BMLayout.floatUD)
            var off = n._fy !== undefined ? n.getPositionY() - n._fy : 0;
            function put(o) {
                n.setPosition(H.x * o[0], H.y * o[1] + off);
                if (n._fy !== undefined) n._fy = H.y * o[1];
                n.setRotation(H.r * o[0] * o[1]);
                if (v) { v.setScaleX(H.sx * o[0]); v.setScaleY(H.sy * o[1]); }
            }
            for (i = 0; i < HAND_WAYS.length; i++) {
                put(HAND_WAYS[i]);
                if (!self._handHit(s)) break;
            }
            if (i >= HAND_WAYS.length) { i = 0; put(HAND_WAYS[0]); }
            this.handWay = i;
        },
        /** Khung tay (stage) đè khung thoại / vật tránh / ló mép? */
        _handHit: function (s) {
            var c = stagePos(this.host, this.hand, 0, 0);
            var r = [c.x - HAND_W / 2, c.y - HAND_H / 2, c.x + HAND_W / 2, c.y + HAND_H / 2];
            var hx = this.host.hx || 540, hy = this.host.hy || 960;
            if (r[0] < -hx || r[2] > hx || r[1] < -hy || r[3] > hy) return true;
            var boxes = [], i;
            if (this.dlg && this.dlg.isVisible()) {
                var dw = DLG_W, dh = DLG_H, dc = stagePos(this.host, this.dlg, 0, 0);
                boxes.push([dc.x - dw / 2 - DLG_PIC, dc.y - dh / 2, dc.x + dw / 2, dc.y + dh / 2 + DLG_TOP]);
            }
            var av = s.avoid || [];
            for (i = 0; i < av.length; i++) {
                var a = av[i], an = a && (a.node || a);
                if (!an || !an.getParent || !an.getParent() || (an.isVisible && !an.isVisible())) continue;
                var ac = stagePos(this.host, an, 0, 0), aw = a.w || 140, ah = a.h || 170;
                boxes.push([ac.x - aw / 2, ac.y - ah / 2, ac.x + aw / 2, ac.y + ah / 2]);
            }
            for (i = 0; i < boxes.length; i++) {
                var b = boxes[i];
                if (r[0] < b[2] && r[2] > b[0] && r[1] < b[3] && r[3] > b[1]) return true;
            }
            return false;
        },
        /**
         * OnFocusPointClicked 0x2900B4 / OnBgOfFocusPointClicked (anywhere) / Update hết giờ: onClick, bước turnOffCollider
         * thì bật lại box1 + box2, sang bước. OnBlackCoverClicked 0x290080 (restore false): onClick rồi sang bước. onClick
         * đóng popup (ClosePopup) thì thôi: gốc vẫn dựng bước sau trên popup đã tắt — không hiện gì.
         */
        _advance: function (restore) {
            var s = this.cur;
            if (this.popup.closed) return;
            if (s && s.onClick) s.onClick(this, s);
            if (this.popup.closed) return;
            if (restore && s && s.pass) this._coll(true);
            this._next();
        },
        _bg: function () { if (this.cur && this.cur.anywhere) this._advance(true); },
        /** Update 0x2901A4: nextTutCountdown > 0 thì trừ deltaTime, <= 0 thì như chạm điểm sáng. */
        _update: function (dt) {
            if (this.popup.closed) return;
            // fb0911 3c: banner hiện / đổi cao khi thoại dưới đang mở -> đặt lại
            var h = this.host;
            if (this.cur && !this.cur.upper && h && (h.bannerPx || 0) !== this._bpx) this.dlg.setPositionY(this._lowY());
            if (!(this.cd > 0)) return;
            this.cd -= Math.min(dt, DT_MAX);
            if (this.cd <= 0) this._advance(true);
        }
    };
    function open(host, steps, o) { return new Tut(host, steps, o); }

    // ------------------------------------------------------------------ Tut2: MatchState0_Tutorial
    /** Cờ 13 (Tut2_FirstBattle) chưa bật: BMMatch vào MatchState0 nếu levelIndex 0. */
    function battleWanted() { return !BMProfile.flag(FLAG.TUT2); }
    /** Bước BMMatch (BMMatch.TUT.steps) -> TutorialInstructionData; timer = timerPos chốt ở ctor. */
    function battleSteps(list, layer, timer) {
        var out = [], i;
        for (i = 0; i < (list || []).length; i++) (function (s) {
            var st = { step: s.step, text: s.text, upper: !!s.upper, auto: s.auto === undefined ? -1 : s.auto,
                       anywhere: !!s.anywhere, pass: !!s.board, hand: false };
            if (s.focus === 'timer') {
                // fb0611d (anh: "ánh sáng cũng ko focus vào thanh thời gian"): gốc chốt timerPos một lần ở ctor (countdown +
                // (extendedScreenWidth - 2,2 m)) -> lệch khỏi thanh đã dời bố cục / nâng banner. Đọc thanh giờ THẬT lúc bước
                // bắt đầu, lỗ sáng elip ôm cả đồng hồ + thanh
                st.focus = layer.timerRect ? function (t, me) {
                    var r = layer.timerRect();
                    me.hole = [r.w, r.h];
                    return { x: r.x, y: r.y };
                } : { x: timer.x, y: timer.y };
            }
            else if (s.focus === 'arrow' && s.timer) {
                // <OnMoveBlock>m__2 0x385C50: focusPos (Vector3.zero) = vị trí mũi tên LÚC bước bắt đầu, SetTimer(2)
                st.focus = { x: 0, y: 0 };
                st.onStart = function (t, me) { me.focus = layer.arrowPos(); t.setTimer(s.timer); };
            } else if (s.focus === 'arrow') {
                // ctor: focusPos = suggestionArrow.position lúc dựng danh sách; <MatchState0_Tutorial>m__0 0x385984 bật mũi tên
                st.focus = layer.arrowPos();
                st.onStart = function () { layer.board.showArrow(true); };
            }
            // <OnMoveBlock>m__1 0x3859DC (bước 5) / m__3 0x385D2C (bước 8)
            if (s.onClick) st.onClick = function () { layer.match.tutEnd(s.onClick); };
            out.push(st);
        })(list[i]);
        return out;
    }
    /**
     * opts.onTut của BMBattleLayer (sau khi màn vẽ sự kiện 'tut'): start = ctor chốt timerPos, mở popup tầng 2 [1, 2];
     * move = Init tại chỗ [3..6]; more = popup còn bật thì Init tại chỗ, không thì mở mới [7, 8]; close (hết nước ở bước 5)
     * = ClosePopup; done (cờ 13) không làm gì thêm.
     */
    function battle(e, layer) {
        if (!e || e.t !== 'tut' || !layer) return;
        var t = layer._bmTut, on = !!(t && t.isOpen());
        if (e.phase === 'close') { if (on) t.close(); return; }
        if (e.phase !== 'start' && e.phase !== 'move' && e.phase !== 'more') return;
        if (e.phase === 'start' || !layer._bmTutTimer) layer._bmTutTimer = layer.timerPos();
        var steps = battleSteps(e.steps, layer, layer._bmTutTimer);
        if (on && e.phase !== 'start') { t.init(steps); return; }
        if (on) t.close();
        layer._bmTut = open(layer, steps, { layer: BATTLE_LAYER });
    }

    // ------------------------------------------------------------------ gợi ý token sau 1-3
    /** OnFinishReceivingReward 0x279620 (người gọi đã xét maxMatLv == 3 và cờ 15): câu cuối bấm = done() một lần. */
    function tokenHint(done, host) {
        var called = false;
        return open(host, [
            { text: TOKEN_TEXT[0] },
            { text: TOKEN_TEXT[1], onClick: function () { if (called) return; called = true; if (done) done(); } }
        ], { layer: TOKEN_LAYER });
    }

    return {
        open: open, stagePos: stagePos, TeleType: TeleType, Tut: Tut,
        battleWanted: battleWanted, battle: battle, battleSteps: battleSteps, tokenHint: tokenHint,
        FLAG: FLAG, SPEED: SPEED, LAYER: LAYER, BATTLE_LAYER: BATTLE_LAYER, TOKEN_LAYER: TOKEN_LAYER, TOKEN_TEXT: TOKEN_TEXT
    };
})();
