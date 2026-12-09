// FILE: src/jsGames/PipoRun/PRCheat.js
/**
 * PRCheat — cheat cho anh test (anh 11/11/2026: "thêm cheat bất tử, thêm cheat mở hết tất cả các ô map"), CHỈ có ở gói test
 * (PR_CHEAT_PKGS, như Dragon Castle / Skewer Sort: chuỗi gói lấy từ NativeUtils.getPackageNameJS, bản app khác dùng chung
 * phần game CDN không bao giờ thấy).
 *  - bất tử: quái / lửa / hết đòn không làm gì; rơi hố thì đặt lại lên mặt đất gần nhất (PRWorld.setGod). Bật / tắt ở bảng
 *    PAUSED (dòng GOD MODE) hoặc bảng CHEATS ở sảnh; lưu hồ sơ (cheatGod), HUD hiện chữ INVINCIBLE.
 *  - mở hết màn: UNLOCK ALL trong bảng CHEATS ở sảnh (mọi màn đã có trong PRLevels).
 *  Sảnh gom mọi cheat vào MỘT nút icon đũa phép góc trên phải (ui4_cheat) mở bảng CHEATS (anh 12/11).
 */
var PR_CHEAT_PKGS = ['com.app.test', 'com.app.test.portrait'];
var PRCheat = (function () {
    function on() {
        var pkg = '';
        try { pkg = typeof NativeUtils !== 'undefined' && NativeUtils.getPackageNameJS ? NativeUtils.getPackageNameJS() : ''; }
        catch (e) { pkg = ''; }
        return PR_CHEAT_PKGS.indexOf(pkg) >= 0;
    }
    function god() { return on() && !!PRSave.get().cheatGod; }
    function toggleGod() {
        var p = PRSave.get();
        p.cheatGod = !p.cheatGod;
        PRSave.flush();
        return p.cheatGod;
    }
    function unlockAll() {
        var p = PRSave.get();
        p.unlocked = PRLevels.order.length - 1;
        PRSave.flush();
    }
    return { on: on, god: god, toggleGod: toggleGod, unlockAll: unlockAll };
})();
