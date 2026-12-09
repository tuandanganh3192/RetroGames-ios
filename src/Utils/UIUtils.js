var UIUtils = {};

var res = {
    // Font 8-bit cua 9 game pixel va mot so game casual - KHONG doi: cac game do
    // can le theo so do rieng cua no (xem setOpticalCenter) va dang dong bang.
    FONT_GAME: "res/fonts/font_8bit.ttf",

    // 01/10 (ban Card Games bo font 8-bit o portal): Paytone One, cung font voi
    // sanh/ban cua 10 game bai (res/CardKit/ui/PaytoneOne.ttf), giay phep OFL
    // (res/fonts/OFL-PaytoneOne.txt). Ban sao rieng o res/fonts vi res/CardKit nam
    // trong phan game cloud, khong co trong APK luc portal can.
    // So do: chu hoa 0,69 em (8-bit 0,50), tam hop lech tam chu hoa 0,07 em
    // (8-bit 0,20) -> doi cho nao thi ha co ~15% va can lai y theo cong thuc
    // y_moi = y_cu - 0,2*co_cu + 0,07*co_moi.
    FONT_UI: "res/fonts/font_ui.ttf",

    // Font RIÊNG cho dòng tên game dưới mỗi ô bìa ở lưới menu (xem GUIs.js,
    // tableCellAtIndex). Không dùng chung FONT_GAME nữa: font_8bit là font điểm
    // ảnh, cỡ nhỏ thì nét bị hụt và tên dài đọc rất mệt — mà tên game là thứ
    // người chơi phải đọc lướt nhiều nhất trong app.
    //
    // Inter SemiBold, giấy phép OFL (res/fonts/OFL-Inter.txt). Inter vẽ ra để
    // đọc ở cỡ nhỏ trên màn hình nên đúng việc ở đây. Bản này đã chốt một nét
    // tĩnh từ font biến thiên (wght 600, opsz 14) và cắt còn Latin, nên chỉ nặng
    // ~21 KB, ngang font_8bit.
    //
    // File này KHÔNG có trong APK cũ, nên nó phải được khai trong `portal.extra`
    // của cdn-parts.json thì máy đã cài mới nhận được — thiếu bước đó là nhãn tên
    // game trắng trơn trên máy thật.
    FONT_MENU_NAME: "res/fonts/font_menu.ttf",

    // Menu DỌC (GUIsPortrait.js, chỉ bản GameUtils.PORTRAIT_PORTAL): Rubik Bold, giấy
    // phép OFL (res/fonts/OFL-Rubik.txt), cắt còn Latin ~39 KB. Chữ hoa 0,70 em, tâm
    // hộp gần trùng tâm chữ - không cần bù kiểu setOpticalCenter. Khai trong
    // portal.extra của cdn-parts.json như font_menu.ttf.
    FONT_PORTRAIT: "res/fonts/font_rubik.ttf"
};

/**
 * Đặt nhãn vào GIỮA MẮT NHÌN của một ô, không phải giữa hình học.
 *
 * font_8bit.ttf khai ascent 1050 / descent -150 trên em 1000, trong khi chữ HOA
 * chỉ cao 500 (sCapHeight) và không có chữ nào thò xuống dưới đường cơ sở trong
 * mấy nhãn nút của app. Nghĩa là hộp dòng cao 1200 đơn vị nhưng nét chữ chỉ
 * chiếm dải 0..500 phía trên đường cơ sở: tâm hộp nằm ở 450, tâm nét chữ nằm ở
 * 250 — lệch 200 đơn vị, tức 1/5 cỡ chữ.
 *
 * cc.Label lấy CHIỀU CAO HỘP làm contentSize, nên setPosition(w/2, h/2) canh
 * đúng hộp và chữ tụt xuống dưới tâm ô 20% cỡ chữ. Ở nút YES/NO cỡ 34 là tụt
 * gần 7px trong một cái nút cao 60 — nhìn ra ngay là chữ dính đáy nút.
 *
 * File .csd gốc của Cocos Studio cũng phải bù tay chuyện này (nhãn PLAY trong
 * PopupNewGame đặt ở 0.52 chiều cao nút chứ không phải 0.5).
 *
 * BÙ NÀY CHỈ ĐÚNG VỚI font_8bit.ttf. Font metric bình thường (Orbitron/Poppins/
 * Fredoka của ba game casual) đã có tâm hộp trùng tâm nét chữ, cộng thêm 20% nữa
 * là chữ ĐỘI LÊN khỏi tâm nút — đúng lỗi "chữ WATCH/GIVE UP hơi cao trong nút" của
 * Galaxy Wing. Nên truyền `font` vào để hàm tự biết có nên bù hay không.
 *
 * Bỏ trống `font` thì vẫn bù như cũ: mọi chỗ gọi 4 tham số đều là nhãn font 8-bit.
 *
 * @param label     ccui.Text / cc.LabelTTF
 * @param x, y      tâm ô muốn canh vào, theo hệ toạ độ của node cha
 * @param fontSize  cỡ chữ đã truyền cho nhãn
 * @param font      (tuỳ chọn) đường dẫn font của nhãn; khác res.FONT_GAME thì không bù
 */
UIUtils.setOpticalCenter = function (label, x, y, fontSize, font) {
    var ratio = (font === undefined || font === res.FONT_GAME)
        ? UIUtils.FONT_OPTICAL_RATIO : 0;
    label.setAnchorPoint(cc.p(0.5, 0.5));
    label.setPosition(x, y + fontSize * ratio);
};

// (450 - 250) / 1000 — xem giải thích trong setOpticalCenter.
UIUtils.FONT_OPTICAL_RATIO = 0.2;

// Từng phải bọc trong CdnUpdater.afterPortal: hồi có tầng "portal", UIUtils nạp
// ở khung hình đầu còn PopupForceUpdate nạp muộn hơn, nên RemoteConfig gọi vào
// đây là có thể gọi trúng lúc lớp kia chưa tồn tại. Nay cả ba cùng nằm trong
// jsList, nạp một lượt trước khi splash chạy — hết khoảng trống để canh.
UIUtils.showForceUpdate = function(forceUpdateContent, forceUpdateUrl){
    // iOS (P2 08/12): link App Store riêng (forceUpdateUrlIOS / appStoreIdIOS) thay link
    // Google Play. Android không vào dòng này.
    if (cc.sys.os === cc.sys.OS_IOS && typeof JsonRemoteConfig !== "undefined")
        forceUpdateUrl = JsonRemoteConfig.getInstance().getForceUpdateUrlForIOS(forceUpdateUrl);
    var isRemovedAds = MyGameAds.getInstance().isRemovedAds();
    if ((!isRemovedAds) && (!gv.guiMgr.getGuiById(GuiId.POPUP_FORCE_UPDATE)))
        gv.guiMgr.addGui(new PopupForceUpdate(forceUpdateContent, forceUpdateUrl), GuiId.POPUP_FORCE_UPDATE, LayerId.LAYER_POPUP);
};

UIUtils.AppearX = function(node, t, distance, delay) {
    if (distance === undefined) distance = 100;
    if (t === undefined) t = 1;
    if (delay === undefined) delay = 0;
    var ori = node.getPosition();
    node.setPositionX(ori.x+distance);
    node.runAction(cc.sequence(
        cc.delayTime(delay),
        cc.moveTo(t, ori).easing(cc.easeBackOut(5))
    ));
};

UIUtils.FadeIn = function(node, t, delay) {
    if (t === undefined) t = 1;
    if (delay === undefined) delay = 0;
    node.setCascadeOpacityEnabled(true);
    node.setOpacity(0);
    node.runAction(cc.sequence(
        cc.delayTime(delay),
        cc.fadeIn(t).easing(cc.easeIn(1.0))
    ));
};


/**
 * Chu bay giua man hinh, nam tren mot vien nen toi bo tron (yeu cau 27/09: chu
 * trang vien do bay tren o game mau sac rat kho doc).
 *
 * 01/10 (anh): co chu con MOT NUA (84 -> 42), sau do tang them 10% (46); nen
 * bo tron hai dau om vua do dai cau chu thay cho dai den gan het be ngang man;
 * dung lau hon cho kip doc: truoc day chu chi ro han 0,2 giay roi mo di, gio ro
 * han 1,6 giay. Cau moi THAY cau dang hien, cham lien tiep khong con chong nhieu
 * lop nen len nhau.
 *
 * @param {string} text   ca cau, vi du "DOWNLOADING GIN RUMMY 26%, PLEASE WAIT..."
 * @param {string} [accent] doan trong cau can to mau noi (ten game). Cau duoc
 *   cat lam ba khuc truoc/ten/sau, moi khuc mot ccui.Text, xep ngang.
 */
UIUtils.FLY_TAG = 27091;
UIUtils.flyText = function(text, accent){
    // Paytone One 46 (42 + 10%): chu hoa cao 32 don vi thiet ke; vien 3 giu ti le
    // nhu ban 84/6. Le nen cung tang 10% theo chu.
    var FONT = res.FONT_UI, SIZE = 46, OUTLINE = 3;
    var PAD_X = 40, PAD_Y = 15;                     // le trong vien nen
    var T_IN = 0.2, T_HOLD = 1.6, T_OUT = 0.4;      // tong 2,2 giay
    var RISE = 33;                                  // troi len nhe suot luc hien
    var pieces = [];
    var at = accent ? text.indexOf(accent) : -1;
    if (at >= 0) {
        pieces.push({ s: text.slice(0, at), accent: false });
        pieces.push({ s: accent, accent: true });
        pieces.push({ s: text.slice(at + accent.length), accent: false });
    } else {
        pieces.push({ s: text, accent: false });
    }
    // ccui.Text do bo khoang trang o dau/cuoi chuoi ("DOWNLOADING " do ra bang
    // "DOWNLOADING"), nen khoang trang giap moi ranh cat phai tu cong bang tay:
    // do be rong mot dau cach bang hieu "X X" - "XX".
    var spaceW = new ccui.Text("X X", FONT, SIZE).getContentSize().width
               - new ccui.Text("XX", FONT, SIZE).getContentSize().width;
    var row = new cc.Node();
    row.setCascadeOpacityEnabled(true);
    var width = 0, height = 0;
    for (var i = 0; i < pieces.length; i++) {
        var m = /^( *)([\s\S]*?)( *)$/.exec(pieces[i].s);
        width += m[1].length * spaceW;
        if (m[2]) {
            var lb = new ccui.Text(m[2], FONT, SIZE);
            lb.enableOutline(cc.color("#A52A2A"), OUTLINE);
            // setTextColor chu khong setColor: setColor nhuom ca vien, ten game
            // thanh vien mau khac phan con lai cua cau.
            if (pieces[i].accent) lb.setTextColor(cc.color(255, 222, 64));
            lb.setAnchorPoint(0, 0.5);
            lb.setPosition(width, 0);
            var sz = lb.getContentSize();
            width += sz.width;
            if (sz.height > height) height = sz.height;
            row.addChild(lb);
        }
        width += m[3].length * spaceW;
    }
    row.setPosition(-width / 2, 0);
    // Cau dai hon man hinh thi thu nho vua khung, khong thi hai dau bi cat mat.
    var maxW = cc.winSize.width - 80 - 2 * PAD_X;
    var scale = width > maxW ? maxW / width : 1;
    var inner = new cc.Node();
    inner.setCascadeOpacityEnabled(true);
    inner.addChild(row);
    inner.setScale(scale);
    // Chu in hoa khong co phan duoi (descender) nen o giua khung chu nhin bi
    // thap; nang len cho vao giua nen (yeu cau 27/09). Paytone One: tam chu hoa
    // thap hon tam hop 0,07 em -> nang dung 0,07 la chu nam giua nen.
    inner.setPositionY(SIZE * 0.07 * scale);

    // Nen: vien bo tron hai dau om vua chu. DrawNode an do mo qua u_alpha
    // (CCDrawNode.cpp) nen mo dan cung chu khi holder fade.
    var bgW = width * scale + 2 * PAD_X;
    var bgH = height * scale + 2 * PAD_Y;
    var bg = new cc.DrawNode();
    var fill = cc.color(0, 0, 0, 205);
    bg.drawPoly(UIUtils.roundRectPoly(-bgW / 2, -bgH / 2, bgW, bgH, bgH / 2), fill, 0, fill);

    var layer = gv.layerMgr.getLayerByIndex(LayerId.LAYER_LOADING);
    // Tim cau dang hien bang tag chu khong giu tham chieu JS: node da bi xoa ma
    // van goi qua wrapper cu thi JSB nem "Invalid Native Object".
    var old = layer.getChildByTag(UIUtils.FLY_TAG);
    var replacing = !!old;
    if (old) {
        old.stopAllActions();
        old.removeFromParent();
    }

    var holder = new cc.Node();
    holder.setCascadeOpacityEnabled(true);
    holder.setTag(UIUtils.FLY_TAG);
    holder.addChild(bg);
    holder.addChild(inner);
    layer.addChild(holder);
    holder.setPosition(cc.winSize.width / 2, cc.winSize.height / 2);
    // Dang co cau cu thi cau moi hien ngay, khong mo tu 0 (do nhap nhay).
    if (replacing) {
        holder.runAction(cc.sequence(cc.delayTime(T_HOLD), cc.fadeOut(T_OUT), cc.removeSelf()));
        holder.runAction(cc.moveBy(T_HOLD + T_OUT, 0, RISE));
    } else {
        holder.setOpacity(0);
        holder.runAction(cc.sequence(cc.fadeIn(T_IN), cc.delayTime(T_HOLD), cc.fadeOut(T_OUT), cc.removeSelf()));
        holder.runAction(cc.moveBy(T_IN + T_HOLD + T_OUT, 0, RISE));
    }
};

/**
 * Da giac LOI bo tron bon goc, dung cho DrawNode.drawPoly (to theo quat tu dinh
 * dau nen chi dung cho hinh loi). r = h/2 la vien hai dau tron.
 */
UIUtils.roundRectPoly = function (x, y, w, h, r) {
    var SEG = 10, pts = [];
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    var cs = [[x + w - r, y + r, -Math.PI / 2], [x + w - r, y + h - r, 0],
              [x + r, y + h - r, Math.PI / 2], [x + r, y + r, Math.PI]];
    for (var c = 0; c < 4; c++) {
        for (var i = 0; i <= SEG; i++) {
            var a = cs[c][2] + (Math.PI / 2) * i / SEG;
            var px = cs[c][0] + Math.cos(a) * r, py = cs[c][1] + Math.sin(a) * r;
            var last = pts.length ? pts[pts.length - 1] : null;
            // r = h/2 thi diem cuoi goc nay trung diem dau goc sau: bo diem trung.
            if (last && Math.abs(last.x - px) < 0.01 && Math.abs(last.y - py) < 0.01) continue;
            pts.push(cc.p(px, py));
        }
    }
    return pts;
};


