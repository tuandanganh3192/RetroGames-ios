var InAppPurchase = cc.Class.extend({

    ctor: function(){
        this.instance = null;
        this.NO_ADS_PRODUCT_ID = "classic.retro.remove_ads";

        this.subsSuccessListener = null;
        this.inAppSuccessListener = null;
    },

    init: function () {
        this.resetListener();
    },

    resetListener: function(){
        this.subsSuccessListener = null;
        this.inAppSuccessListener = null;
    },

    payForSubscriptions: function(productId, successListener){
        this.resetListener();
        this.subsSuccessListener = successListener;
        if (cc.sys.os === cc.sys.OS_ANDROID) {
            jsb.reflection.callStaticMethod("org/cocos2dx/javascript/IAP/InAppPurchase", "payForSubscriptions", "(Ljava/lang/String;)V", productId);
        }
        else if (cc.sys.os === cc.sys.OS_WINDOWS){
            this.onHandlePurchaseSuccess();
        }
    },

    payForInAppProduct: function(productId, successListener){
        this.resetListener();
        this.inAppSuccessListener = successListener;
        if (cc.sys.os === cc.sys.OS_ANDROID) {
            jsb.reflection.callStaticMethod("org/cocos2dx/javascript/IAP/InAppPurchase", "payForInAppProduct", "(Ljava/lang/String;)V", productId);
        }
        else if (cc.sys.os === cc.sys.OS_WINDOWS){
            this.onHandlePurchaseSuccess();
        }
    },

    payForRemoveAds: function(successListener){
        this.payForInAppProduct(this.NO_ADS_PRODUCT_ID, successListener);
    },

    onHandlePurchaseSuccess: function(){
        cc.log("JS onHandlePurchaseSuccess");
        if (this.subsSuccessListener) this.subsSuccessListener();
        if (this.inAppSuccessListener) this.inAppSuccessListener();
        this.resetListener();

    }
});

InAppPurchase.getInstance = function(){
    if (this.instance == null){
        this.instance = new InAppPurchase();
    }
    return this.instance;
};