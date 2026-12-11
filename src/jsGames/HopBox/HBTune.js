// FILE: src/jsGames/HopBox/HBTune.js
/**
 * Hằng số lõi của HopBox (Chick Carton) - làm lại lối chơi Fluffy Drop 1.22.0 (Unity IL2CPP, tên nội bộ "DropCat").
 * MỌI số ở đây lấy từ mã gốc đã giải nén; mỗi số ghi nguồn: Lớp.Trường hoặc hàm + RVA arm64 (mã giả Ghidra ở
 * E:/workspace/scratch-mh/fluffydrop/extracted/decompiled/<namespace>/<Lớp>.c, hằng số gom ở
 * notes/data/hang-so-gameplay-il2cpp.txt). Số nào là của MÌNH (gốc không có, vd cắt lát solver trên JSB) thì ghi "tự chọn".
 *
 * Toạ độ lưới: x sang phải, y XUỐNG (hàng y = 0 ở TRÊN) đúng như gốc (MvpLevelRuntime.GetDispenserFacingOffset
 * RVA 0x022C9C7C: Up = (0,-1)). Đơn vị kéo = ô (CellSize = 1, MvpGamePageController.CellSize).
 * File không đụng cc -> chạy được trong node (tools/hopbox/*.js).
 */
var HBTune = (function () {
    var T = {};

    // ---- Màu: enum ElementColor (dump.cs TypeDefIndex 636), 10 màu, thứ tự giữ nguyên để đối chiếu số liệu gốc.
    T.COLORS = ['white', 'red', 'yellow', 'purple', 'orange', 'lightblue', 'pink', 'darkgreen', 'blue', 'brown'];
    T.NCOLOR = 10;

    // ---- Hướng: DispenserDirection 0 Up, 1 Right, 2 Down, 3 Left (MvpLevelRuntime.GetDispenserFacingOffset RVA 0x022C9C7C)
    T.DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    // Tower kích hoạt ở 4 ô kề, đúng thứ tự mảng gốc (GetDispenserTriggerOffsets RVA 0x022C9650: (0,-1),(1,0),(0,1),(-1,0)).
    T.TOWER_OFFS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    // CatGateDirection bitmask: Top 1 / Right 2 / Bottom 4 / Left 8 (PieceModel.IsCatGateBlocked RVA 0x022CF560).
    T.GATE_TOP = 1; T.GATE_RIGHT = 2; T.GATE_BOTTOM = 4; T.GATE_LEFT = 8;

    // ---- Kéo liên tục (MvpDragMotion / MvpRoundedDragCollision / MvpDragElasticOffset / MvpInputController)
    T.drag = {
        follow: 60,          // MvpDragMotion.FollowSpeed - vận tốc = 60 x lệch (GetVelocity RVA 0x022D5FEC)
        maxSpeed: 60,        // MvpDragMotion.MaxCatchUpSpeed - kẹp +-60 ô/s mỗi trục
        skin: 0.0001,        // MvpDragMotion.ContactSkin - lùi khỏi chỗ chạm (Move RVA 0x022D61B4)
        maxContacts: 4,      // MvpDragMotion.MaxSlideContacts - tối đa 4 lần trượt mỗi bước
        core: 0.48,          // MvpRoundedDragCollision.CoreHalfSize (RefreshSideHit RVA 0x022DA908)
        cornerR: 0.5,        // MvpRoundedDragCollision.CornerRadius (RefreshCornerHit RVA 0x022DA9A0: r^2 = 0.25)
        outer: 0.98,         // MvpRoundedDragCollision.OuterHalfSize
        stepDt: 0.005,       // MvpInputController.MaxMotionTimeStep (GetMotionStepTime RVA 0x022D5C40: 0x3ba3d70a)
        stepDist: 0.2,       // MvpInputController.MaxMotionDistance (0.2 / |v|)
        maxSteps: 128,       // MvpInputController.MaxMotionSteps (TryMoveDuringDrag RVA 0x022D5898: dừng khi i > 0x7e)
        commit: 0.5001,      // MvpInputController.GridCommitDistance (TryCommitDragAxis RVA 0x022D6814)
        blockRadius: 2,      // FillDragBlockedOffsets RVA 0x022C27B0: quét offset -2..2 mỗi trục
        elasticMax: 0.1,     // MvpDragElasticOffset.MaxAxisOffset
        elasticDist: 4,      // MvpDragElasticOffset.DistanceForMaxOffset (|d| x 0.25)
        elasticCurve: 1.2,   // MvpDragElasticOffset.CurveStrength
        elasticFollow: 35,   // MvpDragElasticOffset.FollowSpeed (Refresh RVA 0x022D64FC: 1 - e^(-35 dt))
        settleLerp: 35,      // MvpInputController.DragSettleLerpSpeed (RefreshDragSettle RVA 0x022D7B10)
        settleEps2: 1.0000001e-06, // RefreshDragSettle: dừng khi bình phương khoảng cách <= 1e-6
        settleMinDt: 0.0001, // GetDragSettleLerpT RVA 0x022D9530: dt kẹp >= 0.0001
        sortRaise: 20        // MvpInputController.DragSortingOrderOffset (hố đang kéo nổi lên)
    };

    // ---- Nhịp hiệu ứng (MvpLevelViewBinder const) - lớp hiển thị dùng, lõi không chờ.
    T.fx = {
        catFly: 0.2,             // NormalCatConsumeFlyDuration
        dispenserCatFly: 0.2,    // DispenserCatConsumeFlyDuration
        dropPerCell: 0.204,      // CatConsumeDropDurationPerCell
        dropMin: 0.18,           // CatConsumeMinDropDuration
        dropMax: 0.6,            // CatConsumeMaxDropDuration
        lastFly: 0.34,           // GoalCompletingConsumeFlyDuration
        lastHold: 0.14,          // GoalConsumeBallArrivalHoldSeconds
        pieceGone: 0.22,         // NormalPieceDisappearDuration
        pieceGoneAlpha: 0.5,     // PieceDisappearEndAlpha
        keyFly: 0.36,            // KeyLockFlyDuration
        magnetFly: 0.38,         // MagnetItemFlyDuration
        frozenPulse: 0.22,       // FrozenUnlockPulseDuration
        toolMul: 3,              // ToolConsumeAnimationDurationMultiplier
        queueAdvanceMin: 0.5,    // MvpDispenserViewBase.CardBoxQueueAdvanceMinDurationSeconds (nhả bé kế tiếp sau >= 0.5 s)
        boardSwitch: 0.45,       // MvpGamePageController.InlineBoardSwitchDuration
        guideCells: 3,           // MvpGamePageController.FirstLevelGuideMoveDistanceInCells
        guideTime: 0.9           // MvpGamePageController.FirstLevelGuideMoveDuration
    };

    // ---- Luật màn
    T.rules = {
        deadCheckPieces: 6,      // DeadGameDetection.AutomaticCheckPieceThreshold (ShouldRequestAutomaticCheck: còn < 7)
        deadFirstMagnets: 3,     // MvpGamePageController.DeadGameFirstShowMagnetCount (Help me lần đầu tặng 3 nam châm)
        deadMagnetStagger: 0.08, // MvpGamePageController.DeadGameMagnetFlyStaggerDelay
        shrinkStoneLevel: 150,   // CanApplyShrinkerToPiece RVA 0x022CC354: hố đá chỉ thu được khi màn > 0x95 (149)
        halfway: 0.5,            // DropCatHalfwayPromptController.ProgressThreshold
        halfwayFromLevel: 5,     // MvpGamePageController.HalfwayPromptMainlineMinLevel
        noTimerLevel: 5,         // MvpGamePageController.Level5NoTimerFluffyTargetLevel
        motivateArea: 2,         // MotivationalController.MotivateMinArea (Good)
        motivateAmazingArea: 4,  // MotivationalController.MotivateAmazingMinArea (Amazing)
        motivateCooldown: 2,     // MotivationalController.MotivateFeedbackCooldownSeconds
        stuckSeconds: 15,        // DropCatGameStuckTracker.StuckThresholdSeconds (chỉ đo, không phạt)
        loopStart: 101,          // DropCatAssetUtility.DefaultLoopStartLevel (hết màn lặp từ 101, bỏ màn giới thiệu)
        levelCoins: 10           // pack_tbcommon.level_coins
    };

    // ---- Booster: giá DropCatToolConfig..cctor (DISASM armv7 @0x1241FD4: #0xbe/#0x50/#0x6e/#0x46),
    //      mở pack_tbcommon booster_unlock_magnet/claw/shrinker, tặng đầu PropDatas.GetDefaultValue (DISASM @0x1B9B224: #4,#4,#6).
    //      KHÔNG có Hint: gốc tắt cứng nút (IsFourColumnBoosterHud luôn false, khay 3 ô) - anh chốt bỏ (KE-HOACH 12.8, 3b).
    T.boost = {
        magnet: { price: 190, unlock: 8, grant: 4 },
        claw: { price: 80, unlock: 12, grant: 4 },
        shrinker: { price: 110, unlock: 16, grant: 6 },
        guideSeconds: 40,        // GameUIPanelBase.ToolsGuideSeconds (nhắc dùng booster sau 40 s)
        guideRepeat: 20,         // GameUIPanelBase.ToolsGuideRepeatSeconds
        guideStrongDelay: 15,    // GameUIPanelBase.ToolsGuideStrongDelaySeconds
        guideStrongCount: 3      // GameUIPanelBase.ToolsGuideStrongPlayCount
    };

    // ---- Solver: preset gốc (DropCatSolverOptions) - gốc chạy luồng phụ (Task), mình cắt lát theo khung.
    T.solver = {
        deadlock: { ms: 3500, nodes: 65536, w: 1.5 },   // get_DeadlockCheck RVA 0x0237E9F8 (0xdac ms, 0x10000 nút)
        quick: { ms: 100, nodes: 8192, w: 1.5 },        // get_RuntimeDefault RVA 0x0237E8A4
        sliceMs: 4                                      // tự chọn: ngân sách mỗi khung trên JSB (không có luồng phụ)
    };

    // ---- Độ khó động: game_tbgame_ab_data id 47-49 + DifficultyController
    T.dda = {
        start: 19,               // level_adjust_start
        easier: 3,               // level_adjust_easier (3 màn liền không đạt chuẩn -> tag -1)
        harder: 2,               // level_adjust_harder (2 màn liền đạt -> tag +1)
        tagMin: -5, tagMax: 0,   // DifficultyController.MinUserLevelTag / MaxUserLevelTag
        offsets: [0, -1, 1, -2, 2, -3, -4], // DifficultyController.DifficultyAdjustAreaOffsets (metadata 0x70A878)
        areaMin: 1, areaMax: 10, // TryRemoveFirstAdjustablePieceByArea RVA 0x022E11B0: (area - 1U) < 10
        loopRate: 95             // pack_tbcommon level_standard_rate (màn lặp: chuẩn x 95 %)
    };

    // ---- PRNG mulberry32 + băm FNV-1a (tất định, như SHTune; Math.imul thiếu ở JS cũ thì nhân 2 nửa 16 bit)
    function mul32(a, b) {
        if (Math.imul) { return Math.imul(a, b); }
        var ah = (a >>> 16) & 0xffff, al = a & 0xffff, bh = (b >>> 16) & 0xffff, bl = b & 0xffff;
        return ((al * bl) + (((ah * bl + al * bh) << 16) >>> 0)) | 0;
    }
    T.hash = function (s) {
        var h = 2166136261 >>> 0, i;
        s = String(s);
        for (i = 0; i < s.length; i++) {
            h ^= s.charCodeAt(i);
            h = mul32(h, 16777619) >>> 0;
        }
        return h >>> 0;
    };
    T.rng = function (seed) {
        var a = (seed >>> 0) || 1;
        return {
            next: function () {
                a = (a + 0x6D2B79F5) >>> 0;
                var t = a;
                t = mul32(t ^ (t >>> 15), t | 1);
                t ^= t + mul32(t ^ (t >>> 7), t | 61);
                return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
            },
            int: function (lo, hi) { return lo + Math.floor(this.next() * (hi - lo + 1)); },   // [lo, hi] gồm 2 đầu
            range: function (lo, hi) { return lo + (hi - lo) * this.next(); },
            pick: function (arr) { return arr[Math.floor(this.next() * arr.length)]; },
            shuffle: function (arr) {
                var i, j, t;
                for (i = arr.length - 1; i > 0; i--) {
                    j = Math.floor(this.next() * (i + 1));
                    t = arr[i]; arr[i] = arr[j]; arr[j] = t;
                }
                return arr;
            }
        };
    };
    return T;
})();
if (typeof module !== 'undefined' && module.exports) { module.exports = HBTune; }
