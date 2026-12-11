// FILE: src/jsGames/BattleMatch/BMLayout.js
/**
 * BMLayout — dựng node cocos từ bố cục scene/prefab gốc (BMLayoutData, sinh bởi tools/bm_layout.py) và bắt chạm.
 *
 * Mỗi node gốc thành một cc.Node rỗng (contentSize 0, nên toạ độ con tính từ chính node, như Transform Unity):
 *   p (px) -> setPosition, s -> scale, r -> setRotation(-r) (Unity quay ngược chiều kim), off -> ẩn,
 *   roff (MeshRenderer tắt) -> dựng hình nhưng ẩn, con vẫn hiện,
 *   z (Unity: z nhỏ hơn = gần camera = vẽ sau) -> localZOrder = -z x 1000, bằng nhau thì theo thứ tự cây;
 *   o -> localZOrder do tools/bm_zorder.py tính lại (con của anh em phải đan nhau theo z THẾ GIỚI như Unity);
 *   grp -> cc.NodeGrid (render queue riêng) + globalZOrder = -z thế giới x 1000 cho mọi hình trong cây con, vì
 *          xếp lại anh em không đủ (khung tên đảo: viền sau < icon đảo < mặt trước). Node thêm lúc chạy vào cây
 *          trong nhóm phải gọi BMLayout.restamp(node) (setSprite đã gọi), chữ BMArt.text tự giữ khi đổi chữ.
 * Thành phần hình gắn làm con z 0: sp (sprite), sl (9-slice), rd (tô vòng), tx (chữ TMP), tm (chữ tk2d).
 * Neo camera (tk2dCameraAnchor, ca) đặt lại vị trí theo mép màn THẬT: x ±hx, y ±hy (nửa ngang / nửa cao stage px;
 * hx = 540 trừ khi camera gốc của scene FitHeight — xem stage()).
 * Node có ._def (định nghĩa gốc), ._vis (hình), ._txt (chữ), ._btn (tên hàm onClick gốc), ._hit (BoxCollider).
 * Hiệu ứng gốc theo thành phần (tham số tools/bm_layout.py xuất từ MonoBehaviour đang bật; mã gốc decompiled/_global/
 * <Tên>.c) tự chạy lúc dựng như Start/Update gốc, trừ node code gốc bật/tắt (BOUNCE_BY_CODE / FLOAT_BY_CODE):
 *   bnc  BouncingEffect   [compressDur, jumpDur, delayDur, minY, maxY, maxX]: nghỉ delay -> nén -> bật -> rơi (bounce()).
 *   flt  FloatingUpDownEffect [min, max (px), duration]: y gốc + min <-> gốc + max tuyến tính (floatUD()).
 *   brt  BreathingEffect  [minY, maxY, duration]: Start countdown = Random.Range(0, duration) đang lên; Update cộng /
 *        trừ deltaTime, kẹp [0, duration] rồi đổi chiều; localScale = (1, Lerp(minY, maxY, countdown / duration), 1)
 *        TUYỆT ĐỐI — x về 1 dù prefab đặt khác (ParkInfoPopup "visitors (1)" scale 1,1: gốc vẽ x 1) (breathe()).
 *   fls  FlashingEffect   [duration, minAlphaProportion]: flashingObject = tk2dSprite của CHÍNH node (cả 33 bản gốc;
 *        bản trỏ null — enhanceBtnHighlight của MonsterInfoPopup — Start ném NullReference nên không nháy, không xuất).
 *        Start: originColor = màu sprite, minColor = alpha x minAlpha; Update: hết duration thì đổi tức thời (lần đầu
 *        sang min, rồi origin...), countdown nạp lại = duration (flash()).
 *   rot  RotatingEffect   rotateSpd (độ/giây): eulerAngles.z += rotateSpd x deltaTime mỗi khung, không dừng (spin()).
 *   shk  ShakingEffect    delayShake: Start countdown 0 -> khung đầu rung ngay; Update hết countdown thì nạp delayShake,
 *        localRotation = identity, DOShakeRotation(0,3, (0, 0, 30), 10, 90, fadeOut). StartShaking = countdown 0,
 *        StopShaking = identity + countdown 1e9 (shake()).
 * Mọi vòng lặp là cc.RepeatForever NGOÀI CÙNG (nhét trong cc.Sequence là chết im ở khung đầu trên JSB): pha đầu khác
 * pha lặp (breathe) thì chạy một Sequence ngắn rồi callFunc mới runAction vòng RepeatForever.
 *
 * Chạm: Input gắn MỘT listener cho cả màn. Nút đăng ký theo "tầng" (scope): popup mở là đẩy tầng mới lên và
 * chỉ tầng trên cùng nhận chạm (popup chặn chạm phía dưới như tk2dUI gốc). Chạm không trúng nút nào thì
 * chuyển cho drag handler của tầng (nét vẽ trong trận, cuộn danh sách).
 */
/**
 * BM_FX — bảng hằng hoạt cảnh "wow" của sảnh + popup (anh 05/11: "vào sảnh, mở popup chưa có hiệu ứng, action khiến user
 * wow"). Chỉ THÊM chuyển động: hoạt cảnh vào nào cũng kết thúc đúng toạ độ / tỉ lệ ghi lại trước khi dời (bố cục đã duyệt
 * giữ nguyên). Hàm dùng chung ở BMLayout.fx (pop, slide, breathe, shine, twinkle, burst, flare, count, popup, settle...).
 * Thời gian tính bằng giây, cỡ bằng px gốc (khung 1080).
 */
var BM_FX = {
    DIM: 0.15,                  // lớp tối popup mờ dần vào
    LAND: 0.15,                 // nội dung popup rơi xong (BMLayout.Popup gốc: rơi 0,15 s rồi punch) — mốc bắt đầu so le
    BOX: [0.55, 1.04, 0.15, 0.08],  // khối popup KHÔNG có hiệu ứng mở gốc bung cả khối: từ, vọt, lên, về (~0,23 s)
    POP: [0.6, 1.06, 0.16, 0.1],    // ô / hàng / nút bung: từ, vọt, lên, về
    STEP: 0.07,                 // so le giữa hai món (60-90 ms)
    SLIDE: 0.42,                // trượt vào (thanh trên, thanh tab, biển trại rơi)
    OVER: 14,                   // trượt quá đích (px) rồi lùi về — nảy nhẹ cuối đường trượt
    BREATH: [1.05, 1.4],        // nút chính thở: tỉ lệ đỉnh, chu kỳ
    SHINE: [0.6, 3.4],          // vệt sáng quét nút / biển: thời gian quét, nghỉ giữa hai lượt
    COUNT: [0.6, 12],           // số đếm lên: thời gian, số lần ghi chữ (mỗi lần dựng lại nhãn — đừng tăng)
    TWINKLE: [0.38, 1.8],       // lấp lánh: phóng / thu, nghỉ tối đa giữa hai lần (ngẫu nhiên 0..x)
    BURST: [0.55, 7, 120],      // chùm lấp lánh toả: thời gian, số hạt, bán kính
    FLARE: 0.5,                 // loé (quầng cộng màu phồng rồi tắt)
    BOB: [7, 1.7],              // đảo nhỏ nhún: biên độ px, chu kỳ
    // mảnh có sẵn trong atlas (không vẽ bằng code): sao lấp lánh vàng của trại khoá, quầng mềm, vòng loé, quầng sáng
    ART: { spark: 'OfficialSpriteCollection2/rn_myst_spark', soft: 'fx/CFXM2_T_GlowSoft',
           ring: 'OfficialSpriteCollection2/fx_ring', glow: 'OfficialSpriteCollection2/fx_glow' }
};
var BMLayout = (function () {
    /**
     * tk2dCamera gốc từng scene: resolutionOverride theo tỉ lệ [tử, mẫu] (tk2dCameraResolutionOverride.Match:
     * |cao / rộng x tử - mẫu| < 0,05) -> FitHeight (đủ 1920 px gốc chiều cao, ngang dư ra hai bên), còn lại Wildcard
     * FitWidth (ngang 1080). Điện thoại (cao / rộng >= 1,7) không khớp tỉ lệ nào nên luôn FitWidth; máy 16:10, 3:4...
     * mới FitHeight. Thứ tự giữ như mảng gốc (khớp cái đầu tiên). Bản build Battle Match 3 chỉ có 3 scene (level0..2,
     * tk2dCamera nativeResolution 1080 x 1920, override cuối "4/3" Wildcard): LoadingScene và StartScene cùng danh sách
     * 3/4, 1/1, 10/16, 10/17; MatchScene 3/4, 10/16, 10/17, 2/3.
     */
    var FIT_H = {
        LoadingScene: [[3, 4], [1, 1], [10, 16], [10, 17]],
        StartScene: [[3, 4], [1, 1], [10, 16], [10, 17]],
        MatchScene: [[3, 4], [10, 16], [10, 17], [2, 3]]
    };
    // stage dựng gần nhất: scene, nửa ngang (neo camera / cover mặc định theo nó khi người gọi không truyền hx)
    var curScene = 'LoadingScene', HX = 540;
    // vùng an toàn mép trên (tai thỏ / Dynamic Island, px gốc của stage): chỉ iOS dọc > 0 (GameUtils.safeTopDesign của portal,
    // đơn vị cc.winSize, chia K); Android / portal cũ chưa có hàm = 0 -> neo trên (ca 6-8) + item layout neo T y như cũ
    var ST = 0;
    function safeTopOf(K) {
        var st = (typeof GameUtils !== 'undefined' && GameUtils.safeTopDesign) ? GameUtils.safeTopDesign() : 0;
        return st > 0 && K > 0 ? st / K : 0;
    }
    function fitHeight(scene) {
        var fs = cc.view.getFrameSize(), list = FIT_H[scene] || [];
        if (!fs || !(fs.width > 0)) return false;
        for (var i = 0; i < list.length; i++) if (Math.abs(fs.height / fs.width * list[i][0] - list[i][1]) < 0.05) return true;
        return false;
    }

    function zOrder(def) { return def.o !== undefined ? def.o : Math.round(-(def.z || 0) * 1000); }

    // ------------------------------------------------------------------ nhóm globalZ (def.grp)
    function stampVis(v, gz) {
        v.setGlobalZOrder(gz);
        if (v._spec) v._gz = gz;
        var ch = v.getChildren();
        for (var i = 0; i < ch.length; i++) if (!ch[i]._def) stampVis(ch[i], gz);
    }
    /** wz = z thế giới của node n tính từ gốc nhóm. */
    function stamp(n, wz) {
        n._gzw = wz;
        var ch = n.getChildren(), gz = -wz * 1000;
        for (var i = 0; i < ch.length; i++) {
            if (ch[i]._def) stamp(ch[i], wz + (ch[i]._def.z || 0));
            else stampVis(ch[i], gz);
        }
    }
    /**
     * Node vừa thêm lúc chạy (hình, cây dựng từ def, hiệu ứng): cha nằm trong nhóm globalZ thì đặt theo cha.
     * dz = lệch z thêm (vd -2 khi đang kéo icon lên trước như OnBeginDrag gốc), bỏ trống = về đúng chỗ.
     */
    function restamp(node, dz) {
        var p = node && node.getParent();
        if (!p || p._gzw === undefined) return;
        if (node._def) stamp(node, p._gzw + (node._def.z || 0) + (dz || 0));
        else stampVis(node, -(p._gzw + (dz || 0)) * 1000);
    }

    // ------------------------------------------------------------------ hiệu ứng gốc theo thành phần
    var FX_TAG = 7301;
    // BouncingEffect do code gốc bật/tắt — không tự chạy, code gọi bounce(node, bật). Soát mọi chỗ mã gốc đụng tới
    // BouncingEffect (decompiled/_global):
    //   chestWrapper  GemIslandBehavior.Init(curKey, reqKey): chestBouncingEffect.IsEnabled = reqKey <= curKey (rương
    //                 chìa trên đảo Home chỉ nảy khi đủ chìa);
    //   useBtnActive  ItemInUseItemPopup: bouncingEffect.enabled = quantity > 0 (nút USE còn item mới nảy).
    // MemberObjectManager.skillBtnBouncingEffect (MemberPrefab/skillIcon) cũng do code lái nhưng prefab đó không thuộc bộ
    // UIPrefab sống nên không có trong BMLayoutData.
    var BOUNCE_BY_CODE = { chestWrapper: 1, useBtnActive: 1 };
    // FloatingUpDownEffect do code gốc lái: không có. TutorialIngameManager.EnablePointer chỉ SetActive các skillPointers
    // (hiệu ứng tự chạy khi node bật); FloatingUpDownEffect.SetPos chỉ TutorialManager gọi (TutorialScene, không nằm
    // trong bản build BM).
    var FLOAT_BY_CODE = {};
    /**
     * BouncingEffect: nghỉ delay -> nén compress (y 1 -> minY, x 1 -> maxX) -> bật compress + jump (y minY -> maxY
     * tuyến tính, x về 1 trong khoảng compress đầu) -> rơi jump (y maxY -> 1) -> nghỉ lại. on false = Reset (dừng,
     * trả tỉ lệ gốc). p = [compress, jump, delay, minY, maxY, maxX], mặc định node._def.bnc.
     */
    function bounce(n, on, p) {
        if (!n) return;
        p = p || (n._def && n._def.bnc) || [0.1, 0.15, 3, 0.8, 1.2, 1.1];
        if (!n._bs) n._bs = [n.getScaleX(), n.getScaleY()];
        var sx = n._bs[0], sy = n._bs[1], c = p[0], j = p[1], y1 = p[3] + (p[4] - p[3]) * c / (c + j);
        n.stopActionByTag(FX_TAG);
        n.setScaleX(sx); n.setScaleY(sy);
        if (on === false) return;
        var a = cc.repeatForever(cc.sequence(cc.delayTime(p[2]), cc.scaleTo(c, sx * p[5], sy * p[3]),
                                             cc.scaleTo(c, sx, sy * y1), cc.scaleTo(j, sx, sy * p[4]), cc.scaleTo(j, sx, sy)));
        a.setTag(FX_TAG);
        n.runAction(a);
    }
    /** FloatingUpDownEffect: y qua lại TUYẾN TÍNH gốc + min <-> gốc + max (px), mỗi chiều duration; bắt đầu ở min. */
    function floatUD(n, on, p) {
        if (!n) return;
        p = p || (n._def && n._def.flt);
        if (!p) return;
        if (n._fy === undefined) n._fy = n.getPositionY();
        n.stopActionByTag(FX_TAG + 1);
        if (on === false) { n.setPositionY(n._fy); return; }
        n.setPositionY(n._fy + p[0]);
        var a = cc.repeatForever(cc.sequence(cc.moveBy(p[2], 0, p[1] - p[0]), cc.moveBy(p[2], 0, p[0] - p[1])));
        a.setTag(FX_TAG + 1);
        n.runAction(a);
    }

    var BRT_TAG = FX_TAG + 4;
    /**
     * BreathingEffect: Start countdown = Random.Range(0, duration), isUP; Update countdown += / -= deltaTime (x spd 1, SetSpeed
     * không ai gọi), vượt duration thì kẹp rồi đi xuống, dưới 0 thì kẹp rồi đi lên; localScale = (1, Lerp(minY, maxY,
     * countdown / duration), 1) tuyệt đối — tam giác tuyến tính chu kỳ 2 x duration, pha đầu ngẫu nhiên. p = [minY, maxY,
     * duration], mặc định node._def.brt. on false = dừng, trả tỉ lệ dựng.
     */
    function breathe(n, on, p) {
        if (!n) return;
        p = p || (n._def && n._def.brt);
        if (!p) return;
        if (!n._brs) n._brs = [n.getScaleX(), n.getScaleY()];
        n.stopActionByTag(BRT_TAG);
        if (on === false) { n.setScaleX(n._brs[0]); n.setScaleY(n._brs[1]); return; }
        var lo = p[0], hi = p[1], d = p[2];
        if (!(d > 0)) return;
        var c0 = Math.random() * d;
        n.setScaleX(1);
        n.setScaleY(lo + (hi - lo) * c0 / d);
        // pha đầu (c0 -> đỉnh) khác pha lặp: Sequence ngắn, xong mới runAction vòng RepeatForever (không lồng vào Sequence)
        var a = cc.sequence(cc.scaleTo(d - c0, 1, hi), cc.callFunc(function () {
            var r = cc.repeatForever(cc.sequence(cc.scaleTo(d, 1, lo), cc.scaleTo(d, 1, hi)));
            r.setTag(BRT_TAG);
            n.runAction(r);
        }));
        a.setTag(BRT_TAG);
        n.runAction(a);
    }

    var FLS_TAG = FX_TAG + 5;
    /**
     * FlashingEffect: flashingObject = tk2dSprite của chính node (node._vis). Start: originColor = màu sprite, minColor =
     * cùng màu, alpha x minAlphaProportion; Update: countdown -= deltaTime, <= 0 thì nạp lại duration và đổi màu TỨC THỜI —
     * lần đầu (sau duration) sang min, lần sau về origin... (sóng vuông chu kỳ 2 x duration, bắt đầu ở origin). Chỉ alpha
     * đổi (rgb hai màu như nhau). p = [duration, minAlphaProportion], mặc định node._def.fls. on false = dừng, trả origin.
     */
    function flash(n, on, p) {
        var v = n && n._vis;
        if (!v) return;
        p = p || (n._def && n._def.fls);
        if (!p) return;
        if (v._fla === undefined) v._fla = v.getOpacity();
        v.stopActionByTag(FLS_TAG);
        v.setOpacity(v._fla);
        if (on === false || !(p[0] > 0)) return;
        var a = cc.repeatForever(cc.sequence(cc.delayTime(p[0]), cc.fadeTo(0, Math.round(v._fla * p[1])),
                                             cc.delayTime(p[0]), cc.fadeTo(0, v._fla)));
        a.setTag(FLS_TAG);
        v.runAction(a);
    }

    var ROT_TAG = FX_TAG + 6;
    /**
     * RotatingEffect: mỗi khung eulerAngles += (0, 0, rotateSpd x deltaTime) — quay đều rotateSpd độ/giây, không dừng;
     * Unity dương = ngược chiều kim = cocos góc giảm. spd mặc định node._def.rot. on false = dừng tại góc đang có.
     */
    function spin(n, on, spd) {
        if (!n) return;
        if (spd === undefined) spd = n._def ? n._def.rot : 0;
        n.stopActionByTag(ROT_TAG);
        if (on === false || !spd) return;
        var a = cc.repeatForever(cc.rotateBy(360 / Math.abs(spd), spd > 0 ? -360 : 360));
        a.setTag(ROT_TAG);
        n.runAction(a);
    }

    var SHK_TAG = FX_TAG + 7, SHK1_TAG = FX_TAG + 8;
    /**
     * Một lượt DOShakeRotation(0,3 s, strength (0, 0, 30), vibrato 10, randomness 90, fadeOut true) của DOTween
     * (DOTween.Shake vectorBased): int(10 x 0,3) = 3 đoạn, thời lượng tỉ lệ 1 : 2 : 3 = 0,05 / 0,1 / 0,15 s, TUYẾN TÍNH
     * (SetShake ép Ease.Linear), cộng vào góc lúc bắt đầu (0: vừa đặt identity). Đích: ang = Random.Range(0, 360); đoạn
     * 0 và 1 (đoạn 1 trước đó ang = ang - 180 + Random.Range(-90, 90)): vector (mag cos ang, mag sin ang, 0) quay quanh
     * trục Y góc Random.Range(-90, 90) -> z = -mag cos(ang) sin(góc), x / y kẹp về 0 (strength.x = .y = 0); mag 30 rồi 20
     * (fadeOut trừ 30 / 3 mỗi đoạn); đoạn cuối về 0.
     */
    function shakeOnce(n) {
        var ang = Math.random() * 360, mag = 30, z = [];
        for (var i = 0; i < 2; i++) {
            if (i > 0) ang = ang - 180 + (Math.random() * 180 - 90);
            var t = (Math.random() * 180 - 90) * Math.PI / 180;
            z.push(-mag * Math.cos(ang * Math.PI / 180) * Math.sin(t));
            mag -= 10;
        }
        n.stopActionByTag(SHK1_TAG);
        n.setRotation(0);
        var a = cc.sequence(cc.rotateTo(0.05, -z[0]), cc.rotateTo(0.1, -z[1]), cc.rotateTo(0.15, 0));
        a.setTag(SHK1_TAG);
        n.runAction(a);
    }
    /**
     * ShakingEffect: Start countdown 0 -> rung ngay khung đầu, rồi cứ delayShake giây một lượt (countdown nạp lại lúc bắt
     * đầu rung). on true = StartShaking (countdown 0: rung ngay), on false = StopShaking: góc về 0, thôi lặp — lượt rung
     * đang chạy vẫn chạy nốt về 0 như tween DOTween không bị kill. delay mặc định node._def.shk (thiếu: 1 như .ctor gốc).
     */
    function shake(n, on, delay) {
        if (!n) return;
        if (delay === undefined) delay = n._def && n._def.shk !== undefined ? n._def.shk : 1;
        n.stopActionByTag(SHK_TAG);
        if (on === false) { n.setRotation(0); return; }
        var a = cc.repeatForever(cc.sequence(cc.callFunc(function () { shakeOnce(n); }), cc.delayTime(delay)));
        a.setTag(SHK_TAG);
        n.runAction(a);
    }

    var PUNCH_TAG = FX_TAG + 2;
    /**
     * DOTween DOPunchScale(punch (dx, dy), dur, vibrato, elasticity): floor(vibrato x dur) đoạn (tối thiểu 2), đoạn i
     * dài tỉ lệ (i + 1), mỗi đoạn OutQuad (SetPunch ép); đích lần lượt +punch, -punch x độ mạnh còn lại, +punch..., về 0
     * — cộng vào tỉ lệ lúc bắt đầu. Punch mới lên node đang punch thì về tỉ lệ gốc trước (DOKill + set 1 như gốc).
     */
    function punchScale(n, dx, dy, dur, vib, el, cb) {
        if (!n) return;
        if (n._pb) { n.stopActionByTag(PUNCH_TAG); n.setScaleX(n._pb[0]); n.setScaleY(n._pb[1]); }
        var sx = n.getScaleX(), sy = n.getScaleY(), it = Math.max(2, Math.floor(vib * dur + 1e-4));
        var mag = Math.sqrt(dx * dx + dy * dy), dec = mag / it, st = mag, sum = it * (it + 1) / 2, acts = [], i;
        n._pb = [sx, sy];
        el = el === undefined ? 1 : el;
        for (i = 0; i < it; i++) {
            var k = 0;
            if (i < it - 1) {
                k = i === 0 ? 1 : Math.min(1, (i % 2 ? st * el : st) / mag) * (i % 2 ? -1 : 1);
                st -= dec;
            }
            acts.push(cc.scaleTo(dur * (i + 1) / sum, sx + dx * k, sy + dy * k).easing(cc.easeQuadraticActionOut()));
        }
        acts.push(cc.callFunc(function () { n._pb = null; if (cb) cb(); }));
        var a = cc.sequence(acts);
        a.setTag(PUNCH_TAG);
        n.runAction(a);
    }

    // ------------------------------------------------------------------ tk2dUITweenItem
    /**
     * tk2dUITweenItem (bản game đã sửa), def.tw = [onDownScale x, y, tweenDuration, canButtonBeHeldDown, mã uiItem?]:
     *   ButtonDown (uiItem.OnDown): về onUpScale (tỉ lệ lúc dựng = Awake) rồi Lerp tuyến tính tới onDownScale (giá trị
     *   TUYỆT ĐỐI) trong tweenDuration; ButtonUp (uiItem.OnUp lúc nhả): Lerp về onUpScale. canButtonBeHeldDown 0: không
     *   nghe OnUp, co xong tự về. uiItem nằm ở node khác (MyBasicBtn co khi chạm con buttonBg...): node đó giữ ._tws.
     *   OnDisable: noSfx = 0 -> SoundManager.PlaySFX("sfx_click") (tools/bm_layout.py báo nếu tween nào noSfx /
     *   customClickSfx). Nút bị tắt (SetActive false của chính nó hay cha, popup Recycle, cả scene bị huỷ khi LoadScene)
     *   là kêu, mỗi nút một tiếng chồng nhau; bấm nút bình thường KHÔNG kêu (chỉ thanh tab LowerBarButtonInfos.OnClicked
     *   tự phát sfx_click — BM giữ y hệt). Đo 08/10 trên máy gốc Poke Clash (cùng bản tk2d sửa này): mũi tên đảo về khu đã
     *   mở (nút UNLOCK tắt) kêu, sang khu khoá không kêu; đóng ZoneInfo kêu chồng ~0,45 s sau chạm (Recycle cuối hiệu ứng
     *   đóng); START kêu chồng lúc scene sảnh bị huỷ.
     */
    var TW_TAG = FX_TAG + 3;
    /** setVisible gốc của cc.Node (bỏ qua móc OnDisable). */
    function nodeSetVisible(n, v) { cc.Node.prototype.setVisible.call(n, v); }
    function twTo(t, sx, sy, dur, then) {
        t.stopActionByTag(TW_TAG);
        var a = dur > 0 ? cc.scaleTo(dur, sx, sy) : null;
        if (!a) { t.setScale(sx, sy); if (then) then(); return; }
        if (then) a = cc.sequence(a, cc.callFunc(then));
        a.setTag(TW_TAG);
        t.runAction(a);
    }
    /** t._twK: node bị code thu / phóng sau khi dựng (vd thẻ item video 0,85) — onUp / onDown nhân theo, nhả không bật về 1. */
    function twUpScale(t) { var s = t._def.s || [1, 1], k = t._twK || 1; return [s[0] * k, s[1] * k]; }
    /** ButtonDown của từng tween uiItem này lái. */
    function twDown(list) {
        for (var i = 0; i < list.length; i++) {
            var t = list[i], tw = t._def.tw, up = twUpScale(t), k = t._twK || 1;
            if (tw[2] <= 0) { t.setScale(tw[0] * k, tw[1] * k); continue; }
            t.setScale(up[0], up[1]);
            twTo(t, tw[0] * k, tw[1] * k, tw[2], tw[3] ? null : (function (t, up, d) {
                return function () { twTo(t, up[0], up[1], d); };
            })(t, up, tw[2]));
        }
    }
    function twUp(list) {
        for (var i = 0; i < list.length; i++) {
            var t = list[i], tw = t._def.tw, up = twUpScale(t);
            if (tw[3]) twTo(t, up[0], up[1], tw[2]);
        }
    }
    /** Số tween đang bật trong cây con n (n đang hiện): đếm n và mọi con đang hiện. */
    function activeTweens(n) {
        var c = n._def && n._def.tw ? 1 : 0, ch = n.getChildren();
        for (var i = 0; i < ch.length; i++) {
            var k = ch[i];
            if (k !== n._vis && k !== n._txt && k.isVisible()) c += activeTweens(k);
        }
        return c;
    }
    var _quiet = 0, _collect = null;
    /** Chạy fn không phát tiếng OnDisable (khởi tạo mà bản gốc làm lúc nạp scene, clone làm muộn). */
    function quiet(fn) {
        _quiet++;
        try { fn(); } finally { _quiet--; }
    }
    /**
     * Dựng màn mới như Unity nạp scene: vật bật sẵn trong scene OnEnable trước, Start/Init của script mới tắt bớt -> mỗi
     * tk2dUITweenItem bị tắt kêu sfx_click cùng lúc scene hiện (Poke Clash đo 08/10: về sảnh từ trận, cụm thứ hai lúc
     * StartScene hiện). Clone dựng node lúc chưa gắn vào màn: trong collect(fn, box) các lần tắt cây con có tween (và CreatePool
     * của popup mở lúc khởi tạo) cộng vào box.k thay vì kêu ngay, để màn gắn vào thì kêu một lượt. Trả kết quả fn().
     */
    function collect(fn, box) {
        var prev = _collect;
        _collect = box;
        try { return fn(); } finally { _collect = prev; }
    }
    /** Số tween đang bật của cây con n đang hiện trên màn (0 nếu đang quiet / chưa gắn / bị ẩn). */
    function tweensOn(n) {
        return _quiet || !n || !n.isRunning() || !shown(n) ? 0 : activeTweens(n);
    }
    /** Cây con n sắp tắt / bị gỡ khỏi màn: mỗi tk2dUITweenItem đang bật trong đó phát sfx_click (OnDisable). */
    function disabling(n) {
        if (_quiet || !n) return;
        if (_collect && !n.isRunning()) {
            if (shown(n)) _collect.k += activeTweens(n);
            return;
        }
        var k = tweensOn(n);
        if (k && typeof BMSound !== 'undefined') BMSound.clicks(k);
    }
    function hookedSetVisible(v) {
        if (!v && this.isVisible()) disabling(this);
        nodeSetVisible(this, v);
    }

    /**
     * Popup gốc lấy từ ObjectPool: đóng = Recycle, mở lại = dùng lại đúng instance đó nên các SetActive lần trước vẫn
     * còn (thoại 1 nút mở lại lần hai không kêu). Clone dựng mới mỗi lần nên nhớ trạng thái hiện/ẩn của node chứa tween
     * theo khoá prefab, mỗi màn (host) một kho như pool theo scene.
     * Lần ĐẦU một prefab trong màn: Spawn gọi CreatePool(prefab, 1) = Instantiate rồi SetActive(false) (rồi mới lấy ra,
     * SetActive(true)) -> mọi tween item đang bật THEO PREFAB kêu chồng ngay lúc mở (`firstSpawn`; Poke Clash đo 08/10:
     * lần mở ZoneInfo đầu tiên sau trận kêu, lần hai im), cộng thêm tiếng của các SetActive(false) trong Init như mọi lần.
     */
    function defTweens(def, root) {
        if (!def || (!root && def.off)) return 0;
        var k = def.tw ? 1 : 0, c = def.c || [];
        for (var i = 0; i < c.length; i++) k += defTweens(c[i], false);
        return k;
    }
    function firstSpawn(host, key, def) {
        var made = host._made || (host._made = {});
        if (!key || made[key]) return;
        made[key] = true;
        var k = defTweens(def, true);
        if (!k || _quiet) return;
        if (_collect) _collect.k += k;
        else if (typeof BMSound !== 'undefined') BMSound.clicks(k);
    }
    function poolSnap(root) {
        var m = {};
        (function walk(n) {
            if (n._twIn && n._k !== undefined) m[n._k] = n.isVisible();
            var ch = n.getChildren();
            for (var i = 0; i < ch.length; i++) if (ch[i]._twIn) walk(ch[i]);
        })(root);
        return m;
    }
    function poolApply(root, m) {
        (function walk(n) {
            if (n._twIn && m[n._k] !== undefined) nodeSetVisible(n, m[n._k]);
            var ch = n.getChildren();
            for (var i = 0; i < ch.length; i++) if (ch[i]._twIn) walk(ch[i]);
        })(root);
    }

    function make(def, o, ctx) {
        var n = def.grp ? new cc.NodeGrid() : new cc.Node();
        n._def = def;
        n._k = ctx.k++;
        n.setName(def.n);
        var p = def.p || [0, 0];
        if (def.ca !== undefined && o.hy) {
            var hx = o.hx || HX;
            p = [[-hx, 0, hx][def.ca % 3], [-o.hy, 0, ST > 0 ? o.hy - ST : o.hy][Math.floor(def.ca / 3)]];
        }
        n.setPosition(p[0], p[1]);
        if (def.s) { n.setScaleX(def.s[0]); n.setScaleY(def.s[1]); }
        if (def.r) n.setRotation(-def.r);
        if ((def.off && !(o.show && o.show[def.n])) || (o.hide && o.hide[def.n])) n.setVisible(false);
        var vis = null;
        if (def.sp) vis = BMArt.sprite(def.sp, def.ss);
        else if (def.sl) vis = BMArt.sliced(def.sl, def.dim, def.bd, def.an, def.ss);
        else if (def.rd) vis = BMArt.radial(def.rd, def.rad[1], def.rad[0], def.ss);
        else if (def.pbar) vis = BMArt.bar(def.pbar, 1, def.ss);      // thanh mặt cắt thẳng (màn tải 3 lớp)
        if (vis) {
            // tk2d nhân màu đỉnh cho cả sprite 9-slice: buttonBg là ảnh TRẮNG chờ tô, hộp chi tiết hệ #222222ee,
            // nút hồi sinh #ffaaf4, thanh item trong trận #ffffffdd
            if (def.col) BMArt.tint(vis, def.col);
            if (def.roff) vis.setVisible(false);
            n.addChild(vis, 0);
            n._vis = vis;
        }
        if (def.tx && !def.tx.off && !def.roff) {
            n._txt = BMArt.text(def.tx, def.box2 || null);
            n.addChild(n._txt, 1);
        } else if (def.tm) {
            var tm = def.tm, an = tm.an === undefined ? 4 : tm.an;
            n._txt = BMArt.text({ t: tm.t, f: 'NotoSans', fs: 10 * (tm.sc ? tm.sc[1] : 1), c: tm.c || '#ffffffff',
                                  al: Math.floor(an / 3) * 4 + an % 3, ol: [0.25, '#000000ff'] }, [0, 0, an]);
            n.addChild(n._txt, 1);
        }
        if (def.btn) { n._btn = def.btn; n._hit = def.box || null; }
        if (def.twi !== undefined) ctx.twi[def.twi] = n;
        var twIn = !!def.tw;
        if (def.tw) ctx.tws.push(n);
        var kids = def.c || [];
        for (var i = 0; i < kids.length; i++) {
            var kn = make(kids[i], o, ctx);
            if (kn._twIn) twIn = true;
            n.addChild(kn, zOrder(kids[i]));
        }
        // SetActive(false) lên node chứa tween (chính nó hoặc cha) = OnDisable của tween: setVisible(false) gọi disabling
        if (twIn) { n._twIn = true; n.setVisible = hookedSetVisible; }
        if (def.grp) stamp(n, 0);
        // hiệu ứng gốc chạy vô điều kiện (như Start/Update gốc, kể cả node đang tắt); node code gốc lái
        // (BOUNCE_BY_CODE / FLOAT_BY_CODE) để code lo
        if (def.bnc && !BOUNCE_BY_CODE[def.n]) bounce(n, true);
        if (def.flt && !FLOAT_BY_CODE[def.n]) floatUD(n, true);
        if (def.brt) breathe(n, true);
        if (def.fls) flash(n, true);
        if (def.rot) spin(n, true);
        if (def.shk !== undefined) shake(n, true);
        return n;
    }

    /** Dựng từ khoá BMLayoutData ('pausepopup', 'StartScene'...) hoặc từ định nghĩa; gốc kiểu mảng gói vào một node. */
    function build(src, o) {
        o = o || {};
        var def = typeof src === 'string' ? BMLayoutData[src] : src;
        if (!def) { cc.log('BMLayout: khong co ' + src); return new cc.Node(); }
        var ctx = { twi: {}, tws: [], k: 0 }, root;
        if (def instanceof Array || (def.length !== undefined && !def.n)) {
            root = new cc.Node();
            for (var i = 0; i < def.length; i++) root.addChild(make(def[i], o, ctx), zOrder(def[i]));
        } else root = make(def, o, ctx);
        // uiItem lái tween: chính node tween, hoặc node mã tw[4] (dựng một phần cây mà đích nằm ngoài thì không co)
        for (var k = 0; k < ctx.tws.length; k++) {
            var t = ctx.tws[k], tw = t._def.tw, ui = tw.length > 4 ? ctx.twi[tw[4]] : t;
            if (ui) (ui._tws || (ui._tws = [])).push(t);
        }
        return root;
    }
    /** Định nghĩa gốc theo đường dẫn tên ('StartScene', 'tk2dCamera/Anchor (UpperRight)'). */
    function def(rootKey, path) {
        var d = BMLayoutData[rootKey], parts = path ? path.split('/') : [];
        var list = d instanceof Array ? d : [d];
        for (var i = 0; i < parts.length; i++) {
            var hit = null;
            for (var k = 0; k < list.length; k++) if (list[k].n === parts[i]) { hit = list[k]; break; }
            if (!hit) return null;
            if (i === parts.length - 1) return hit;
            list = hit.c || [];
        }
        return d;
    }
    /** Tìm node con theo đường dẫn tên. */
    function find(node, path) {
        if (!node) return null;
        var parts = path.split('/');
        for (var i = 0; i < parts.length && node; i++) node = node.getChildByName(parts[i]);
        return node || null;
    }
    /** Mọi node con (đệ quy) có tên hàm onClick = method. */
    function buttons(node, method, out) {
        out = out || [];
        if (node._btn && (method === undefined || node._btn === method)) out.push(node);
        var ch = node.getChildren();
        for (var i = 0; i < ch.length; i++) buttons(ch[i], method, out);
        return out;
    }
    function setText(node, s) { if (node && node._txt) node._txt.setText(s); }
    /** tk2dSlicedSprite.dimensions = (w, h) texel lúc chạy: dựng lại hình 9-slice của node; w hay h <= 0 thì không vẽ. */
    function sliceSize(n, w, h) {
        var d = n && n._def;
        if (!d || !d.sl) return;
        if (h === undefined) h = d.dim[1];
        if (n._slW === w && n._slH === h) return;
        n._slW = w; n._slH = h;
        if (n._vis) n._vis.removeFromParent(true);
        n._vis = null;
        if (w <= 0 || h <= 0) return;
        var v = BMArt.sliced(d.sl, [w, h], d.bd, d.an, d.ss);
        if (d.col) BMArt.tint(v, d.col);
        n.addChild(v, 0);
        n._vis = v;
        restamp(v);
    }
    function shown(node) {
        while (node) {
            if (!node.isVisible()) return false;
            node = node.getParent();
        }
        return true;
    }

    // ------------------------------------------------------------------ chạm
    /**
     * Tầng chạm. drag = {began, moved, ended, scrollOver} nhận chạm không trúng nút; watch = {began, moved, ended} nhận MỌI
     * chạm của tầng (trúng nút hay không, như script gốc đọc thẳng Input mỗi khung: bộ vuốt đổi tab SceneTabScrollWrapper).
     */
    function Scope(name) { this.name = name || ''; this.btns = []; this.drag = null; this.watch = null; this.modal = true; }
    /**
     * Gắn handler cho node (có ._hit gốc, hoặc o.rect = [cx, cy, w, h] px cục bộ). Co khi nhấn: các tk2dUITweenItem gốc
     * mà uiItem là node này (hoặc o.ui = node uiItem khi handler gắn lên node khác) — nút gốc không có tween thì không co;
     * o.press false = không co; node tự dựng (không từ prefab) muốn co thì o.down = tỉ lệ. o.within(pt màn) = false thì
     * bỏ qua (nút trong khung cuộn bị cắt). o.top: xét TRƯỚC mọi nút khác của tầng (nút nằm trên popup, như "+" thanh
     * gem sảnh trên popup tầng 0-1). o.fixed: nút nằm ngoài vùng cuộn của tầng (thanh tab, thanh gem sảnh) — kéo
     * không chuyển thành cuộn. Bấm nút không phát tiếng (tiếng click gốc nằm ở OnDisable của tween). Trả bản ghi để gỡ.
     */
    Scope.prototype.on = function (node, fn, o) {
        if (!node) return null;
        o = o || {};
        var tws = o.press === false ? [] : ((o.ui || node)._tws || []);
        var r = { n: node, fn: fn, rect: o.rect || node._hit || null, tws: tws,
                  down: o.press === false || tws.length ? 0 : (o.down || 0),
                  within: o.within || null, top: !!o.top, fixed: !!o.fixed };
        this.btns.push(r);
        return r;
    };
    /** Gắn cả loạt theo tên hàm onClick gốc: map = {OnPauseBtnClicked: fn, ...}. */
    Scope.prototype.bind = function (root, map) {
        var list = buttons(root);
        for (var i = 0; i < list.length; i++) {
            var f = map[list[i]._btn];
            if (f) this.on(list[i], f);
        }
    };
    /** Đưa các nút của node lên xét TRƯỚC mọi nút khác của tầng (mũi tên nằm đè vùng chạm to của đảo). */
    Scope.prototype.topmost = function (node) {
        for (var i = 0; i < this.btns.length; i++) if (this.btns[i].n === node) this.btns[i].top = true;
    };
    Scope.prototype.off = function (node) {
        for (var i = this.btns.length - 1; i >= 0; i--) if (this.btns[i].n === node) this.btns.splice(i, 1);
    };
    function hitBtn(b, pt) {
        var n = b.n;
        if (!n.getParent() || !shown(n) || (b.within && !b.within(pt))) return false;
        var lp = n.convertToNodeSpace(pt), r = b.rect;
        if (!r) {
            var vs = n._vis ? n._vis.getBoundingBox() : null;
            return !!vs && cc.rectContainsPoint(vs, lp);
        }
        return Math.abs(lp.x - r[0]) <= r[2] / 2 && Math.abs(lp.y - r[1]) <= r[3] / 2;
    }
    Scope.prototype.hit = function (pt) {
        var i;
        for (i = this.btns.length - 1; i >= 0; i--) if (this.btns[i].top && hitBtn(this.btns[i], pt)) return this.btns[i];
        for (i = this.btns.length - 1; i >= 0; i--) if (!this.btns[i].top && hitBtn(this.btns[i], pt)) return this.btns[i];
        return null;
    };

    /** Bộ bắt chạm của một màn: input = new BMLayout.Input(layer); input.push(scope)... */
    function Input(target) {
        var self = this;
        this.stack = [];
        this.cur = null;
        this.enabled = true;
        this.listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) { return self._began(t.getLocation()); },
            onTouchMoved: function (t) { self._moved(t.getLocation()); },
            onTouchEnded: function (t) { self._ended(t.getLocation(), false); },
            onTouchCancelled: function (t) { self._ended(t.getLocation(), true); }
        });
        cc.eventManager.addListener(this.listener, target);
    }
    var IP = Input.prototype;
    /** Đẩy tầng chạm; z = z vẽ của popup (tầng nền màn không có z = dưới cùng). Tầng xếp theo z, cùng z thì tầng đẩy
     *  sau ở trên: popup tầng thấp mở sau (MonsterInfo dưới tutorial lên cấp) không cướp chạm của popup nằm trên. */
    IP.push = function (scope, z) {
        scope.z = z === undefined ? -1 : z;
        var i = this.stack.length;
        while (i > 0 && this.stack[i - 1].z > scope.z) i--;
        this.stack.splice(i, 0, scope);
        this._cancel();
        return scope;
    };
    IP.pop = function (scope) {
        var k = this.stack.indexOf(scope);
        if (k >= 0) this.stack.splice(k, 1);
        this._cancel();
    };
    IP.top = function () { return this.stack[this.stack.length - 1] || null; };
    /** Nút đang nhấn: ButtonDown của tween gốc (hoặc co tức thì o.down cho node tự dựng). */
    function pressDown(c) {
        var b = c.b;
        if (b.tws.length) twDown(b.tws);
        else if (b.down) b.n.setScale(c.s0x * b.down, c.s0y * b.down);
    }
    /** Nhả / huỷ / chuyển thành cuộn: ButtonUp (uiItem.OnUp) — tween giữ được thì về onUpScale. */
    function pressUp(c) {
        var b = c.b;
        fxHoldBtn(b, false);
        if (b.tws.length) twUp(b.tws);
        else if (b.down) b.n.setScale(c.s0x, c.s0y);
    }
    IP._cancel = function () {
        var c = this.cur;
        this.cur = null;
        if (!c) return;
        if (c.b) pressUp(c);
        if (c.drag && c.drag.ended) c.drag.ended(c.last, true);
        if (c.w && c.w.ended) c.w.ended(c.last, true);
    };
    /**
     * tk2dUIItem.Release (bản tk2d game đã sửa): nút nhấn lúc chạm xuống thì bấm khi nhả nếu điểm nhả cách điểm nhấn dưới
     * GameTools.uiItemClickThreshold = (0,02 x chiều cao màn)² (DatabaseCenter, px màn). CurrentOverUIItem của game đã bỏ
     * Exit: ngón tay đi đâu giữa chừng cũng không mất nhấn, nên OverrideClearAllChildrenPresses lúc vùng cuộn bắt đầu trượt
     * cũng không bỏ nhấn gì. Vuốt (>= 50 px) không bấm nút dưới ngón tay chỉ vì nhả quá xa (Poke Clash đo 08/10: vuốt
     * rời tab Breed không tính chạm trứng, chạm thường cùng chỗ thì tính). BM tính ngưỡng y hệt (DatabaseCenter).
     */
    function clickSlop() { return 0.02 * cc.winSize.height; }
    IP._began = function (pt) {
        if (!this.enabled) return false;
        var sc = this.top();
        if (!sc) return false;
        var w = sc.watch || null;
        if (w && w.began) w.began(pt);
        var b = sc.hit(pt);
        if (b) {
            // nút đang thở (BM_FX): dừng thở, về tỉ lệ gốc TRƯỚC khi ghi tỉ lệ nhả / tween nhấn chạy
            fxHoldBtn(b, true);
            this.cur = { b: b, s0x: b.n.getScaleX(), s0y: b.n.getScaleY(), last: pt, start: pt, drag: null, w: w };
            pressDown(this.cur);
            // nút nằm trong vùng cuộn: kéo đủ xa thì chuyển thành cuộn
            this.cur.alt = !b.fixed && sc.drag && sc.drag.scrollOver ? sc.drag : null;
            return true;
        }
        if (sc.drag && sc.drag.began && sc.drag.began(pt) !== false) {
            this.cur = { b: null, drag: sc.drag, last: pt, start: pt, w: w };
            return true;
        }
        if (w) { this.cur = { b: null, drag: null, last: pt, start: pt, w: w }; return true; }
        return sc.modal;
    };
    IP._moved = function (pt) {
        var c = this.cur;
        if (!c) return;
        c.last = pt;
        if (c.b && c.alt && cc.pDistance(pt, c.start) > 18 && c.alt.began && c.alt.began(c.start) !== false) {
            pressUp(c);
            c.b = null; c.drag = c.alt;
        }
        if (c.drag && c.drag.moved) c.drag.moved(pt);
        if (c.w && c.w.moved && this.cur === c) c.w.moved(pt);
    };
    IP._ended = function (pt, cancel) {
        var c = this.cur;
        this.cur = null;
        if (!c) return;
        var b = c.b;
        if (c.drag) { if (c.drag.ended) c.drag.ended(pt, cancel); }
        else if (b) {
            pressUp(c);
            var sc = this.top();
            if (!cancel && sc && sc.btns.indexOf(b) >= 0 && b.n.getParent() && shown(b.n) &&
                cc.pDistance(pt, c.start) < clickSlop()) b.fn(b.n);
        }
        if (c.w && c.w.ended) c.w.ended(pt, cancel);
    };
    IP.release = function () {
        if (this.listener) cc.eventManager.removeListener(this.listener);
        this.listener = null;
    };

    // ------------------------------------------------------------------ stage + popup
    /**
     * Node "stage" = camera gốc của scene (FIT_H): giữa màn, scale K = winW / 1080 (FitWidth) hoặc winH / 1920
     * (FitHeight); bên trong là px gốc. n.hx / n.hy = nửa ngang / nửa cao màn tính bằng px gốc (FitWidth: hx = 540).
     * Không truyền scene = scene của stage dựng gần nhất (LoadingCover phủ lên màn đang có).
     */
    function stage(parent, z, scene) {
        scene = scene || curScene;
        var ws = cc.winSize, fh = fitHeight(scene), K = fh ? ws.height / 1920 : ws.width / 1080, n = new cc.Node();
        n.setPosition(ws.width / 2, ws.height / 2);
        n.setScale(K);
        parent.addChild(n, z || 0);
        n.K = K; n.hx = fh ? ws.width / 2 / K : 540; n.hy = ws.height / 2 / K;
        n.st = ST = safeTopOf(K);
        curScene = scene; HX = n.hx;
        return n;
    }

    /**
     * Tầng popup gốc: LevelDesignData.popupUILayerZ = z Unity của 5 tầng (-7 / -11 / -15 / -19 / -23, BMData.design.popupZ);
     * cocos: tầng i ở z 500 + 50 i (như engine Monster Catch). Thanh trên của StartScene nằm ở z thế giới -13 (GemBar,
     * goldBtn) và -12 (expBtn, heartBtn): tầng 0-1 (-7, -11) nằm SAU chúng nên các thanh vẫn sáng trên popup; từ tầng
     * TOP_TIER = 2 (-15) lớp tối phủ cả các thanh -> đặt trên host.topZ.
     */
    var POPUP_Z = typeof BMData !== 'undefined' && BMData.design && BMData.design.popupZ ? BMData.design.popupZ : null;
    var LAYER_Z = [], TOP_TIER = 2;
    for (var li = 0; li < (POPUP_Z ? POPUP_Z.length : 5); li++) LAYER_Z.push(500 + 50 * li);
    /** z cocos của tầng popup 0..LAYER_Z.length - 1 (kẹp); tầng >= TOP_TIER nằm trên các thanh trên sảnh (host.topZ). */
    function layerZ(host, layer) {
        layer = Math.max(0, Math.min(LAYER_Z.length - 1, layer || 0));
        if (layer >= TOP_TIER && host.topZ) return host.topZ + 10 + (layer - TOP_TIER) * 50;
        return LAYER_Z[layer];
    }
    /** Node con đầu tiên (đệ quy, theo chiều sâu) tên name. */
    function deep(node, name) {
        var ch = node.getChildren(), i, r;
        for (i = 0; i < ch.length; i++) if (ch[i].getName() === name) return ch[i];
        for (i = 0; i < ch.length; i++) if ((r = deep(ch[i], name))) return r;
        return null;
    }
    /** Toạ độ y cục bộ của node c ứng với dời dy px stage (chia tỉ lệ các cha tới gốc popup). */
    function localDy(c, root, dy) {
        var s = 1, p = c.getParent();
        while (p && p !== root.getParent()) { s *= p.getScaleY() || 1; p = p.getParent(); }
        return dy / s;
    }

    /**
     * Popup dựng từ prefab gốc: gắn vào host.stage ở z cao, đẩy một tầng chạm (chặn chạm phía dưới như tk2dUI).
     * host = {stage, input, hy, topZ?}; o = {show, hide, z, layer, effect}. layer = popupUILayer gốc (z -7/-11/-15/-19/-23):
     * từ 2 trở lên lớp tối phủ cả các thanh trên sảnh (gốc ở z -12 / -13), nên đặt trên host.topZ; dưới 2 thì các thanh
     * vẫn sáng trên popup.
     * Mở/đóng theo PopupBase gốc (EssentialInit / ClosePopup), def.pb = [transparentBg, contentObject] của prefab;
     * effect = closePopupEffect (mặc định true; SwitchMember, BundleAndAdReward gốc truyền false = hiện/tắt tức thì):
     *   có contentObject: mở = rơi từ trên một màn xuống trong 0,15 s rồi punch (0,2, -0,2) 0,3 s; đóng = punch đó rồi
     *                     bay lên một màn trong 0,15 s. Lớp tối transparentBg tắt ngay lúc bắt đầu đóng.
     *   không có:         mở không hiệu ứng; đóng = cả popup trượt lên 1,1 màn trong 0,4 s (OutQuad).
     * o.spawn = PopupBase.SpawnPopupEffect (BuyMonsterPopup gốc gọi thêm): CẢ popup (kể cả lớp tối) từ trên 1,1 màn trượt
     * về chỗ trong 0,2 s (DOLocalMoveY, OutQuad), chạy cùng lúc với nội dung rơi + punch.
     */
    function Popup(host, key, o) {
        o = o || {};
        this.host = host;
        this.node = build(key, { hy: host.hy, hx: host.hx || (host.stage && host.stage.hx), show: o.show, hide: o.hide });
        this.node.setVisible(true);
        this.key = typeof key === 'string' ? key : null;
        firstSpawn(host, this.key, this.node._def);
        if (this.key && host._pool && host._pool[this.key]) poolApply(this.node, host._pool[this.key]);
        var pb = (this.node._def && this.node._def.pb) || [null, null];
        this.fx = o.effect !== false;
        this.dim = pb[0] ? deep(this.node, pb[0]) : null;
        this.content = pb[1] ? deep(this.node, pb[1]) : null;
        // EssentialInit: transparentBg.SetActive(true) (instance lấy lại từ pool đã tắt nó lúc đóng); reskin wow 05/11: lớp
        // tối mờ dần vào BM_FX.DIM giây (không đổi độ mờ cuối)
        if (this.dim) { this.dim.setVisible(true); fxDim(this.dim); }
        // z theo tầng gốc (popupUILayerZ), cùng tầng thì popup mở sau nằm trên; tầng thấp mở sau vẫn nằm DƯỚI tầng cao
        // (tutorial lên cấp tầng 2 mở MonsterInfo tầng 0 phía sau nó)
        var pops = host._pops || (host._pops = []), z = o.z || 0, i;
        if (!z) {
            var base = layerZ(host, o.layer);
            z = base + 1;
            for (i = 0; i < pops.length; i++) if (pops[i].z >= base && pops[i].z < base + 40) z = Math.max(z, pops[i].z + 1);
        }
        this.z = z;
        pops.push(this);
        host.stage.addChild(this.node, z);
        this.scope = host.input.push(new Scope(typeof key === 'string' ? key : 'popup'), z);
        this.closed = false;
        var c = this.content;
        if (this.fx && c) {
            var y0 = c.getPositionY(), up = localDy(c, this.node, 2 * host.hy);
            this._cy = y0;
            c.setPositionY(y0 + up);
            c.runAction(cc.sequence(cc.moveTo(0.15, c.getPositionX(), y0).easing(cc.easeQuadraticActionOut()),
                                    cc.callFunc(function () { punchScale(c, 0.2, -0.2, 0.3, 10, 1); })));
        }
        if (o.spawn) {
            var nx = this.node.getPositionX(), ny = this.node.getPositionY();
            this.node.setPositionY(ny + 2 * host.hy * 1.1);
            this.node.runAction(cc.moveTo(0.2, nx, ny).easing(cc.easeQuadraticActionOut()));
        }
    }
    var PP = Popup.prototype;
    PP.find = function (path) { return find(this.node, path); };
    PP.text = function (path, s) { setText(find(this.node, path), s); };
    PP.on = function (path, fn, opt) {
        var n = typeof path === 'string' ? find(this.node, path) : path;
        if (!n) cc.log('BMLayout.Popup: khong co nut ' + path);
        return this.scope.on(n, fn, opt);
    };
    PP.bind = function (map) { this.scope.bind(this.node, map); };
    PP.show = function (path, on) { var n = find(this.node, path); if (n) n.setVisible(on !== false); return n; };
    /** Đóng (hiệu ứng như PopupBase.ClosePopup gốc); now = gỡ ngay không hiệu ứng (đổi màn, dọn sạch). */
    PP.close = function (now) {
        if (this.closed) return;
        this.closed = true;
        var pops = this.host._pops, k = pops ? pops.indexOf(this) : -1;
        if (k >= 0) pops.splice(k, 1);
        this.host.input.pop(this.scope);
        var node = this.node, c = this.content, host = this.host, key = this.key;
        // Recycle cuối hiệu ứng đóng (ngay nếu không có hiệu ứng): tween của popup OnDisable -> sfx_click chồng nhau;
        // instance về pool giữ nguyên trạng thái cho lần mở sau
        function gone() {
            if (!node.getParent()) return;
            if (key) (host._pool || (host._pool = {}))[key] = poolSnap(node);
            disabling(node);
            node.removeFromParent(true);
        }
        if (now === true || !this.fx || !node.getParent()) gone();
        else {
            if (this.dim) this.dim.setVisible(false);
            if (c) {
                var x = c.getPositionX(), y = this._cy !== undefined ? this._cy : c.getPositionY();
                var up = localDy(c, node, 2 * this.host.hy);
                c.stopAllActions();
                c.setPositionY(y);
                punchScale(c, 0.2, -0.2, 0.3, 10, 1, function () {
                    c.runAction(cc.sequence(cc.moveTo(0.15, x, y + up).easing(cc.easeQuadraticActionOut()), cc.callFunc(gone)));
                });
            } else {
                node.runAction(cc.sequence(cc.moveBy(0.4, 0, 2 * this.host.hy * 1.1).easing(cc.easeQuadraticActionOut()),
                                           cc.callFunc(gone)));
            }
        }
        if (this.onClose) this.onClose();
    };

    /**
     * Cuộn dọc có quán tính (danh sách shop, bộ sưu tập): độ cuộn s = content.y - y ban đầu, trong [0, max()]
     * (kéo lên = s tăng). began/moved/ended nhận toạ độ màn (drag của tầng chạm), update(dt) gọi mỗi khung.
     * K = scale của stage (đổi điểm màn -> px gốc).
     */
    function VScroll(content, max, K) {
        this.c = content; this.max = max; this.K = K || 1;
        this.v = 0; this.held = false; this.y0 = content.getPositionY(); this.last = 0; this.t = 0;
    }
    VScroll.prototype = {
        pos: function () { return this.c.getPositionY() - this.y0; },
        set: function (s) { this.c.setPositionY(this.y0 + s); },
        began: function (pt) { this.held = true; this.last = pt.y; this.t = Date.now(); this.v = 0; this.c.stopAllActions(); return true; },
        moved: function (pt) {
            var dy = (pt.y - this.last) / this.K, s = this.pos(), m = Math.max(0, this.max());
            this.set(s + ((s < 0 && dy < 0) || (s > m && dy > 0) ? dy * 0.4 : dy));
            var now = Date.now(), dt = Math.max(1, now - this.t) / 1000;
            this.v = 0.6 * this.v + 0.4 * (dy / dt);
            this.last = pt.y; this.t = now;
        },
        ended: function () { this.held = false; if (Date.now() - this.t > 120) this.v = 0; },
        update: function (dt) {
            if (this.held) return;
            var s = this.pos(), m = Math.max(0, this.max());
            if (s < 0 || s > m) {
                var tgt = s < 0 ? 0 : m;
                s += (tgt - s) * Math.min(1, dt * 12);
                if (Math.abs(tgt - s) < 1) s = tgt;
                this.v = 0;
                this.set(s);
                return;
            }
            if (Math.abs(this.v) < 8) { this.v = 0; return; }
            this.set(Math.max(-80, Math.min(m + 80, s + this.v * dt)));
            this.v *= Math.pow(0.04, dt);
        },
        /** Cuộn tới s trong t giây (mặc định 0,3). */
        to: function (s, t) {
            this.v = 0;
            this.c.stopAllActions();
            this.c.runAction(cc.moveTo(t || 0.3, this.c.getPositionX(), this.y0 + Math.max(0, Math.min(this.max(), s))).easing(cc.easeSineOut()));
        },
        reset: function () { this.v = 0; this.c.stopAllActions(); this.set(0); }
    };

    /**
     * FullLayoutScaler gốc: mọi sprite nền đánh dấu FullLayoutScaler phủ kín chiều cao máy (2 x hy) và rộng tối
     * thiểu minW px (mặc định bề ngang stage gần nhất, 2 x hx) — máy dài hơn 16:9 hay camera FitHeight không lộ mép đen.
     */
    function cover(root, hy, minW) {
        (function walk(n) {
            var d = n._def;
            if (d && d.mb && d.mb.indexOf('FullLayoutScaler') >= 0 && n._vis && d.sp) {
                var ax = BMArt.axes(d.sp), sz = BMArt.size(d.sp), ss = d.ss || [1, 1];
                if (ax && sz.w > 0 && sz.h > 0) {
                    n._vis.setScaleX(Math.max(ss[0], (minW || 2 * HX) / sz.w) * ax[0]);
                    n._vis.setScaleY(Math.max(ss[1], (hy * 2 + 8) / sz.h) * ax[1]);
                }
            }
            var ch = n.getChildren();
            for (var i = 0; i < ch.length; i++) walk(ch[i]);
        })(root);
    }

    /**
     * TabManager.SetScreenFit / ScreenfitBehavior.SetLayoutFullScreen gốc: tk2dUILayout kéo theo mép màn THẬT
     * (SetBounds = ScreenExtents), item neo một mép (T / B / L / R) dời theo mép đó; neo cả hai mép một trục (nền) đã có
     * cover(). root đặt ở tâm stage; hx mặc định = nửa ngang stage gần nhất.
     */
    function fitLayouts(root, hy, hx) {
        hx = hx || HX;
        (function walk(n, x, y) {
            var d = n._def;
            if (d && d.lay && d.li) {
                var dTop = (ST > 0 ? hy - ST : hy) - (y + d.lay[3]), dBot = -hy - (y + d.lay[1]);
                var dL = -hx - (x + d.lay[0]), dR = hx - (x + d.lay[2]);
                for (var k in d.li) {
                    var f = d.li[k], c = n.getChildByName(k);
                    if (!c) continue;
                    var t = f.indexOf('T') >= 0, b = f.indexOf('B') >= 0, l = f.indexOf('L') >= 0, r = f.indexOf('R') >= 0;
                    if (t !== b) c.setPositionY(c.getPositionY() + (t ? dTop : dBot));
                    if (l !== r) c.setPositionX(c.getPositionX() + (l ? dL : dR));
                }
            }
            var ch = n.getChildren();
            for (var i = 0; i < ch.length; i++) if (ch[i]._def) walk(ch[i], x + ch[i].getPositionX(), y + ch[i].getPositionY());
        })(root, 0, 0);
    }

    // ------------------------------------------------------------------ hoạt cảnh "wow" (BM_FX, anh 05/11)
    /*
     * Quy ước: hoạt cảnh vào (pop / slide) mang WOW_TAG và ghi tỉ lệ / vị trí CUỐI vào node._fxS / node._fxP lúc bắt đầu
     * (đang chạy dở mà gọi lại thì dùng lại số đã ghi, không ghi số giữa chừng) -> settle(list) dừng và đặt thẳng về đích
     * (tutorial sảnh chốt toạ độ ngay khung đầu). Chỉ dùng cho node không ai khác đổi tỉ lệ / vị trí. Vòng lặp (thở, vệt
     * sáng, lấp lánh, nhún) là cc.RepeatForever NGOÀI CÙNG, pha trễ đầu chạy Sequence ngắn rồi callFunc mới dựng vòng lặp
     * (action tạo sẵn để hoãn bị JSB nhả). callFunc chỉ đụng chính node mang action (node bị gỡ là action bị dọn theo).
     */
    var WOW_TAG = FX_TAG + 20, BREATH_TAG = FX_TAG + 21, CNT_TAG = FX_TAG + 22, BOB_TAG = FX_TAG + 23;
    function fxOut(a) { return a.easing(cc.easeSineOut()); }
    function fxIo(a) { return a.easing(cc.easeSineInOut()); }
    function fxValid(n) { return !!n && !(cc.sys && cc.sys.isObjectValid && !cc.sys.isObjectValid(n)); }
    /** Tỉ lệ cuối của node (ghi một lần mỗi lượt hoạt cảnh vào). */
    function fxBaseS(n) {
        if (!n._fxOn || !n._fxS) n._fxS = [n.getScaleX(), n.getScaleY()];
        return n._fxS;
    }
    function fxBaseP(n) {
        if (!n._fxOn || !n._fxP) n._fxP = [n.getPositionX(), n.getPositionY()];
        return n._fxP;
    }
    function fxRun(n, acts, list) {
        n._fxOn = 1;
        acts.push(cc.callFunc(function () { n._fxOn = 0; }));
        var a = cc.sequence(acts);
        a.setTag(WOW_TAG);
        n.runAction(a);
        if (list) list.push(n);
    }
    /**
     * Món chờ lượt bung (anh 06/11: "Popup Rate: 2 button Later và Rate ở trạng thái bé như lỗi do phải chờ effect sao"):
     * ẨN hẳn tới lượt (setVisible gốc của cc.Node — không qua móc OnDisable kêu sfx_click), tới lượt mới hiện và bung. Trong
     * lúc chờ, code khác gọi n.setVisible(v) thì chỉ ghi lại ý muốn (_fxWant), tới lượt áp đúng ý đó (nút đã bị tắt trong lúc
     * chờ thì không hiện lại). Node đang ẩn sẵn thì không đụng.
     */
    function fxHide(n) {
        if (n._fxWait || !n.isVisible()) return;
        n._fxWait = { own: Object.prototype.hasOwnProperty.call(n, 'setVisible') ? n.setVisible : null };
        n._fxWant = true;
        nodeSetVisible(n, false);
        n.setVisible = function (v) { n._fxWant = !!v; };
    }
    function fxUnhide(n) {
        var w = n._fxWait;
        if (!w) return;
        n._fxWait = null;
        if (w.own) n.setVisible = w.own;
        else delete n.setVisible;
        nodeSetVisible(n, n._fxWant);
    }
    /**
     * Bung: tỉ lệ cuối x from -> x over -> x 1 (POP; o.box = BOX cho cả khối popup), trễ delay. Chờ tới lượt thì ẨN (fxHide),
     * tới lượt hiện ở x from (o.from 0 = hiện từ không: 0,01 để phép đổi toạ độ chạm không chia 0). list = nơi ghi node để
     * settle.
     */
    function fxPop(n, delay, o, list) {
        if (!n) return;
        o = o || {};
        var P = o.box ? BM_FX.BOX : BM_FX.POP, s = fxBaseS(n), from = o.from !== undefined ? o.from : P[0];
        var over = o.over || P[1];
        from = Math.max(0.01, from);
        n.stopActionByTag(WOW_TAG);
        fxUnhide(n);
        n.setScaleX(s[0] * from); n.setScaleY(s[1] * from);
        var acts = [];
        if (delay > 0) {
            fxHide(n);
            acts.push(cc.delayTime(delay), cc.callFunc(function () { fxUnhide(n); }));
        }
        acts.push(fxOut(cc.scaleTo(P[2], s[0] * over, s[1] * over)), fxIo(cc.scaleTo(P[3], s[0], s[1])));
        fxRun(n, acts, list);
    }
    /** Trượt vào từ (vị trí cuối + (dx, dy)), quá đích OVER px rồi lùi về; dur mặc định SLIDE. */
    function fxSlide(n, dx, dy, delay, list, dur) {
        if (!n) return;
        var p = fxBaseP(n), d = Math.sqrt(dx * dx + dy * dy) || 1, ox = -dx / d * BM_FX.OVER, oy = -dy / d * BM_FX.OVER;
        dur = dur || BM_FX.SLIDE;
        n.stopActionByTag(WOW_TAG);
        n.setPosition(p[0] + dx, p[1] + dy);
        fxRun(n, [cc.delayTime(delay || 0), fxOut(cc.moveTo(dur * 0.78, p[0] + ox, p[1] + oy)),
                  fxIo(cc.moveTo(dur * 0.22, p[0], p[1]))], list);
    }
    /**
     * Trượt ngang tương đối (moveBy: chỉ trục x, y người khác đặt giữa chừng vẫn giữ) — mục trong vùng cuộn mà code khác dời
     * dọc (mục Shop). x cuối ghi một lần (x các mục này không ai đổi).
     */
    function fxSlideX(n, dx, delay, dur) {
        if (!n) return;
        if (!n._fxOn || n._fxX === undefined) n._fxX = n.getPositionX();
        n.stopActionByTag(WOW_TAG);
        n.setPositionX(n._fxX + dx);
        fxRun(n, [cc.delayTime(delay || 0), fxOut(cc.moveBy(dur || BM_FX.SLIDE, -dx, 0))]);
    }
    /** Dừng hoạt cảnh vào của các node trong list, đặt thẳng tỉ lệ / vị trí cuối. */
    function fxSettle(list) {
        if (!list) return;
        for (var i = 0; i < list.length; i++) {
            var n = list[i];
            if (!fxValid(n) || !n._fxOn) continue;
            n.stopActionByTag(WOW_TAG);
            fxUnhide(n);
            n._fxOn = 0;
            if (n._fxS) { n.setScaleX(n._fxS[0]); n.setScaleY(n._fxS[1]); }
            if (n._fxP) n.setPosition(n._fxP[0], n._fxP[1]);
        }
        list.length = 0;
    }
    /**
     * Thở: tỉ lệ cuối <-> x k (BREATH), chu kỳ t, bắt đầu sau delay. Nhấn nút đang thở (Input) thì dừng thở, trả tỉ lệ gốc
     * cho tween nhấn tk2d chạy đúng; nhả là thở lại.
     */
    function fxBreathe(n, delay, k, t) {
        if (!n) return;
        var B = BM_FX.BREATH, r = n._fxB;
        if (!r) r = n._fxB = { s: (n._fxOn && n._fxS) ? n._fxS : [n.getScaleX(), n.getScaleY()], k: k || B[0], t: t || B[1] };
        n.stopActionByTag(BREATH_TAG);
        var a = cc.sequence(cc.delayTime(delay || 0), cc.callFunc(function () {
            if (n._fxHold) return;
            var s = r.s, h = r.t / 2;
            var loop = cc.repeatForever(cc.sequence(fxIo(cc.scaleTo(h, s[0] * r.k, s[1] * r.k)), fxIo(cc.scaleTo(h, s[0], s[1]))));
            loop.setTag(BREATH_TAG);
            n.runAction(loop);
        }));
        a.setTag(BREATH_TAG);
        n.runAction(a);
    }
    function fxHold(n, on) {
        if (!n || !n._fxB) return;
        if (on) {
            n._fxHold = true;
            n.stopActionByTag(BREATH_TAG);
            n.setScaleX(n._fxB.s[0]); n.setScaleY(n._fxB.s[1]);
        } else if (n._fxHold) {
            n._fxHold = false;
            fxBreathe(n, 0.2);
        }
    }
    function fxHoldBtn(b, on) {
        if (!b) return;
        fxHold(b.n, on);
        for (var i = 0; i < b.tws.length; i++) if (b.tws[i] !== b.n) fxHold(b.tws[i], on);
    }
    /** Nhún lên xuống tại chỗ (moveBy: cộng dồn đúng 0 mỗi chu kỳ, không lệch vị trí người khác đặt). */
    function fxBob(n, delay, amp, t) {
        if (!n) return;
        amp = amp || BM_FX.BOB[0]; t = t || BM_FX.BOB[1];
        n.stopActionByTag(BOB_TAG);
        var a = cc.sequence(cc.delayTime(delay || 0), cc.callFunc(function () {
            var loop = cc.repeatForever(cc.sequence(fxIo(cc.moveBy(t / 2, 0, amp)), fxIo(cc.moveBy(t / 2, 0, -amp))));
            loop.setTag(BOB_TAG);
            n.runAction(loop);
        }));
        a.setTag(BOB_TAG);
        n.runAction(a);
    }
    /** Sprite hiệu ứng từ mảnh atlas, neo giữa, cạnh ngang = px (px gốc); add = cộng màu. */
    function fxSprite(name, px, add) {
        if (typeof BMArt === 'undefined' || !BMArt.sprite) return null;
        var s = BMArt.sprite(name), g = BMArt.size ? BMArt.size(name) : null;
        if (!s || !g || !(g.w > 0)) return null;
        if (s.setAnchorPoint) s.setAnchorPoint(0.5, 0.5);
        var f = px / g.w;
        s.setScaleX(s.getScaleX() * f); s.setScaleY(s.getScaleY() * f);
        if (add && s.setBlendFunc && cc.SRC_ALPHA !== undefined) s.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        return s;
    }
    /** Hộp hình của nút (toạ độ cục bộ node): khung hình (_vis) hoặc của nền nút con, không có thì hộp chạm gốc. */
    function fxBox(n) {
        var v = n._vis, ch, i, h;
        if (!v) {
            ch = n.getChildren();
            for (i = 0; i < ch.length && !v; i++) if (ch[i]._vis && (ch[i]._btn || /bg/i.test(ch[i].getName()))) v = ch[i]._vis;
        }
        if (v && v.getBoundingBox) {
            var r = v.getBoundingBox();
            if (r && r.width > 0) return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height };
        }
        h = n._hit;
        if (h && h[2] > 0) return { x: h[0], y: h[1], w: h[2], h: h[3] };
        return null;
    }
    /**
     * Vệt sáng quét qua nút / biển: quầng mềm cộng màu ép dẹt, nghiêng, chạy trái -> phải (mờ vào / mờ ra ở hai đầu cho khỏi
     * lộ mép ngoài hình), nghỉ SHINE[1] giây rồi lại. Con của chính node (thở / bung theo). o = {delay, gap, op, z, dz}.
     */
    function fxShine(n, o) {
        if (!n) return null;
        o = o || {};
        var b = fxBox(n);
        if (!b) return null;
        var S = BM_FX.SHINE, hh = b.h, tw = Math.min(hh * 0.42, 64), s = fxSprite(BM_FX.ART.soft, tw, true);
        if (!s) return null;
        // quầng mềm vuông: cạnh ngang tw, kéo dọc tới 1,15 bề cao nút
        s.setScaleY(s.getScaleX() * hh * 1.15 / tw);
        s.setRotation(18);
        s.setOpacity(0);
        var x0 = b.x - b.w / 2 + tw * 0.4, x1 = b.x + b.w / 2 - tw * 0.4, y = b.y, gap = o.gap || S[1], d = S[0];
        s.setPosition(x0, y);
        n.addChild(s, o.z || 60);
        restamp(s, o.dz === undefined ? -0.05 : o.dz);
        var op = o.op || 170;
        s.runAction(cc.sequence(cc.delayTime(o.delay || 0), cc.callFunc(function () {
            s.runAction(cc.repeatForever(cc.sequence(cc.callFunc(function () { s.setPosition(x0, y); }),
                                                     fxIo(cc.moveTo(d, x1, y)), cc.delayTime(gap))));
            s.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(d * 0.35, op), cc.delayTime(d * 0.3), cc.fadeTo(d * 0.35, 0),
                                                     cc.delayTime(gap))));
        })));
        return s;
    }
    /**
     * Lấp lánh tại chỗ: sao 4 cánh (mảnh rn_myst_spark) phóng - thu, xoay đều, nghỉ ngẫu nhiên. o = {s: cỡ px, delay, frame,
     * dz (lệch z trong nhóm globalZ), add}. Trả node.
     */
    function fxTwinkle(parent, x, y, z, o) {
        if (!parent) return null;
        o = o || {};
        var T = BM_FX.TWINKLE, k = fxSprite(o.frame || BM_FX.ART.spark, o.s || 44, !!o.add);
        if (!k) return null;
        var sc = k.getScaleX(), rest = o.gap !== undefined ? o.gap : 0.4 + Math.random() * T[1];
        k.setPosition(x, y);
        k.setScale(sc * 0.01);
        parent.addChild(k, z || 0);
        restamp(k, o.dz);
        k.runAction(cc.repeatForever(cc.rotateBy(1, 90)));
        k.runAction(cc.sequence(cc.delayTime(o.delay || 0), cc.callFunc(function () {
            k.runAction(cc.repeatForever(cc.sequence(fxOut(cc.scaleTo(T[0], sc)), fxIo(cc.scaleTo(T[0], sc * 0.01)),
                                                     cc.delayTime(rest))));
        })));
        return k;
    }
    /** Chùm lấp lánh toả ra một lần (hạt tự gỡ). o = {n, r, d, s, delay, dz, frame}. */
    function fxBurst(parent, x, y, z, o) {
        if (!parent) return;
        o = o || {};
        var B = BM_FX.BURST, n = o.n || B[1], r = o.r || B[2], d = o.d || B[0], i;
        for (i = 0; i < n; i++) (function (i) {
            var k = fxSprite(o.frame || BM_FX.ART.spark, (o.s || 40) * (0.65 + Math.random() * 0.6), !!o.add);
            if (!k) return;
            var sc = k.getScaleX(), a = (i / n + Math.random() * 0.12) * Math.PI * 2, rr = r * (0.6 + Math.random() * 0.4);
            k.setPosition(x, y);
            k.setScale(sc * 0.2);
            parent.addChild(k, z || 0);
            restamp(k, o.dz);
            k.runAction(cc.sequence(cc.delayTime(o.delay || 0), fxOut(cc.moveTo(d, x + Math.cos(a) * rr, y + Math.sin(a) * rr)),
                                    cc.removeSelf()));
            k.runAction(cc.sequence(cc.delayTime(o.delay || 0), fxOut(cc.scaleTo(d * 0.35, sc)), cc.scaleTo(d * 0.65, sc * 0.05)));
            k.runAction(cc.rotateBy((o.delay || 0) + d, 140));
        })(i);
    }
    /** Loé: quầng (fx_glow cộng màu, hoặc o.frame — vòng fx_ring) phồng rồi tắt, tự gỡ. o = {s, delay, op, dz, frame}. */
    function fxFlare(parent, x, y, z, o) {
        if (!parent) return;
        o = o || {};
        var F = BM_FX.FLARE, k = fxSprite(o.frame || BM_FX.ART.glow, o.s || 260, true);
        if (!k) return;
        var sc = k.getScaleX();
        k.setPosition(x, y);
        k.setScale(sc * 0.3);
        k.setOpacity(0);
        parent.addChild(k, z || 0);
        restamp(k, o.dz);
        k.runAction(cc.sequence(cc.delayTime(o.delay || 0), fxOut(cc.scaleTo(F, sc))));
        k.runAction(cc.sequence(cc.delayTime(o.delay || 0), cc.fadeTo(F * 0.2, o.op || 220), cc.fadeTo(F * 0.8, 0),
                                cc.removeSelf()));
    }
    /**
     * Đầu popup / biển tên (linh vật + ruy băng in chữ): bung từ nhỏ vọt to rồi về, quầng loé phía sau + chùm lấp lánh phía
     * trước lúc chạm đích. o = {dy: lệch tâm loé, s: cỡ loé, r: bán kính chùm, dz: lệch z nhóm globalZ}.
     */
    function fxHead(n, delay, o) {
        if (!n || !n.getParent()) return;
        o = o || {};
        var par = n.getParent(), x = n.getPositionX(), y = n.getPositionY() + (o.dy || 0), z = n.getLocalZOrder();
        delay = delay || 0;
        fxPop(n, delay, { from: 0.35, over: 1.1 }, o.list);
        fxFlare(par, x, y, z - 1, { s: o.s || 560, delay: delay + 0.1, op: 170, dz: o.dz });
        fxBurst(par, x, y, z + 1, { delay: delay + 0.14, r: o.r || 260, n: 9, s: 50, dz: o.dz });
    }
    /**
     * Số đếm lên: ghi fmt(v) COUNT[1] lần trong dur (mặc định COUNT[0]) từ from tới to (giảm tốc cuối), trễ delay. Chữ cuối
     * = fmt(to). Người khác ghi chữ thật sau đó thì gọi countStop trước. o = {dur, delay, fmt, done: gọi khi ghi xong số cuối}.
     */
    function fxCount(n, from, to, o) {
        if (!n || !n._txt) return;
        o = o || {};
        var C = BM_FX.COUNT, N = C[1], dur = o.dur || C[0], fmt = o.fmt || String, acts = [cc.delayTime(o.delay || 0)], i;
        n.stopActionByTag(CNT_TAG);
        setText(n, fmt(from));
        for (i = 1; i <= N; i++) (function (v) {
            acts.push(cc.delayTime(dur / N), cc.callFunc(function () { setText(n, fmt(v)); }));
        })(i === N ? to : Math.round(from + (to - from) * (1 - (1 - i / N) * (1 - i / N))));
        if (o.done) acts.push(cc.callFunc(o.done));
        var a = cc.sequence(acts);
        a.setTag(CNT_TAG);
        n.runAction(a);
    }
    function fxCountStop(n) { if (n) n.stopActionByTag(CNT_TAG); }
    /** Lớp tối của popup mờ dần vào (sprite thường; 9-slice không mờ được trên JSB thì để nguyên). */
    function fxDim(dim) {
        if (!dim) return;
        var v = dim._vis, ch, i;
        if (!v) {
            ch = dim.getChildren();
            for (i = 0; i < ch.length && !v; i++) if (ch[i]._vis && ch[i]._def && ch[i]._def.sp && /whiteBackground/.test(ch[i]._def.sp)) v = ch[i]._vis;
        }
        if (!v || !v.setOpacity || (v._def && v._def.sl)) return;
        if (v._fxO === undefined) v._fxO = v.getOpacity();
        v.stopActionByTag(WOW_TAG);
        v.setOpacity(0);
        var a = cc.fadeTo(BM_FX.DIM, v._fxO);
        a.setTag(WOW_TAG);
        v.runAction(a);
    }
    /**
     * Nội dung popup hiện so le sau khi khối đã vào: o.box = khối bung cả cụm (popup KHÔNG có hiệu ứng mở gốc), o.items bung
     * lần lượt từ mốc t0 (mặc định: popup rơi xong LAND; popup không hiệu ứng thì gần như ngay), o.main = nút chính (một
     * hoặc mảng: bung sau cùng rồi thở + vệt sáng quét; o.shine false = không quét). Trả thời điểm món cuối bung xong.
     */
    function fxPopup(p, o) {
        o = o || {};
        var P = BM_FX.POP, k = 0, i, d, t0 = o.t0;
        if (o.box) fxPop(o.box, 0, { box: true });
        if (t0 === undefined) t0 = p && p.fx && p.content ? BM_FX.LAND : (o.box ? 0.08 : 0.04);
        var items = o.items || [], mains = !o.main ? [] : (o.main instanceof Array ? o.main : [o.main]);
        for (i = 0; i < items.length; i++) {
            if (!items[i]) continue;
            fxPop(items[i], t0 + k * BM_FX.STEP, o.from !== undefined ? { from: o.from } : null);
            k++;
        }
        for (i = 0; i < mains.length; i++) {
            if (!mains[i]) continue;
            d = t0 + k * BM_FX.STEP;
            fxPop(mains[i], d);
            fxBreathe(mains[i], d + P[2] + P[3] + 0.05);
            if (o.shine !== false) fxShine(mains[i], { delay: d + 0.5 });
            k++;
        }
        return t0 + Math.max(0, k - 1) * BM_FX.STEP + P[2] + P[3];
    }

    /** Khung cắt chữ nhật (ClippingNode + stencil DrawNode vẽ một lần): x, y, w, h là góc dưới trái + cỡ, toạ độ của parent. */
    function clip(parent, x, y, w, h, z) {
        var st = new cc.DrawNode();
        st.drawPoly([cc.p(x, y), cc.p(x + w, y), cc.p(x + w, y + h), cc.p(x, y + h)], cc.color(255, 255, 255, 255), 0, cc.color(255, 255, 255, 255));
        var cn = new cc.ClippingNode(st);
        parent.addChild(cn, z || 0);
        return cn;
    }

    return {
        build: build, def: def, find: find, buttons: buttons, setText: setText, shown: shown, zOrder: zOrder,
        restamp: restamp, bounce: bounce, floatUD: floatUD, punchScale: punchScale, deep: deep, layerZ: layerZ,
        breathe: breathe, flash: flash, spin: spin, shake: shake,
        /** Hoạt cảnh "wow" dùng chung (BM_FX): xem các hàm fx* ở trên. */
        fx: { pop: fxPop, slide: fxSlide, slideX: fxSlideX, settle: fxSettle, breathe: fxBreathe, hold: fxHold, bob: fxBob,
              sprite: fxSprite, box: fxBox, shine: fxShine, twinkle: fxTwinkle, burst: fxBurst, flare: fxFlare,
              count: fxCount, countStop: fxCountStop, dim: fxDim, popup: fxPopup, head: fxHead, TAG: WOW_TAG },
        Scope: Scope, Input: Input, stage: stage, Popup: Popup, VScroll: VScroll, clip: clip, cover: cover,
        fitLayouts: fitLayouts, sliceSize: sliceSize,
        FIT_H: FIT_H, LAYER_Z: LAYER_Z, TOP_TIER: TOP_TIER, BOUNCE_BY_CODE: BOUNCE_BY_CODE, FLOAT_BY_CODE: FLOAT_BY_CODE,
        /** z Unity (popupUILayerZ gốc) của tầng popup layer (kẹp như layerZ). */
        popupZ: function (layer) {
            return POPUP_Z ? POPUP_Z[Math.max(0, Math.min(POPUP_Z.length - 1, layer || 0))] : undefined;
        },
        /** Cây con sắp bị gỡ (cả màn khi đổi scene): tween đang bật phát sfx_click như OnDisable gốc. */
        disabling: disabling, quiet: quiet, collect: collect, tweensOn: tweensOn,
        collecting: function () { return !!_collect; },
        /** Neo camera tk2d -> vị trí px trên stage (0 LowerLeft .. 8 UpperRight). */
        anchor: function (ca, hy, hx) { hx = hx || HX; return cc.p([-hx, 0, hx][ca % 3], [-hy, 0, hy][Math.floor(ca / 3)]); },
        /** Nửa ngang (px gốc) của stage dựng gần nhất = GameTools.extendedScreenWidth / 2. */
        hx: function () { return HX; },
        /** Vùng an toàn mép trên (px gốc) của stage dựng gần nhất: iOS dọc > 0, còn lại 0. */
        safeTop: function () { return ST; }
    };
})();
