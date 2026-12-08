/**
 * Bản iOS LITE (nhánh ios-lite-no-games, 09/12/2026): mở app -> màn loading (src/Boot/LiteBoot.js) -> Thư viện nhập
 * game (src/UI/IOSLibraryUI.js) -> chơi bằng màn giả lập native. Chạy hoàn toàn offline: không CDN (BootCdn bỏ qua
 * mạng), không remote config, không quảng cáo, không Premium, không analytics, không thông báo.
 * Danh sách file JS: project.json (jsList).
 */
var gv = gv || {};
var fr = fr || {};

cc.game.onStart = function () {
    cc.view.enableRetina(true);
    cc.view.adjustViewPort(true);
    GameUtils.setupDesignResolution();
    cc.view.resizeWithBrowserSize(true);
    cc.director.setDisplayStats(false);
    jsb.fileUtils.addSearchPath("res");

    gv.mainScene = new cc.Scene();
    gv.mainScene.retain();
    cc.director.runScene(gv.mainScene);
    gv.layerMgr = new LayerMgr();
    gv.layerMgr.addLayers(gv.mainScene);
    gv.guiMgr = new GuiMgr();
    gv.layerMgr.getLayerByIndex(LayerId.LAYER_LOADING).addChild(new LiteBoot());
};
cc.game.run();
