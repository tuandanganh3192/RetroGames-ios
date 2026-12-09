/**
 * Created by user on 14/10/2015.
 */

var AppearEffects = {
    NONE: 1,
    ZOOM: 2,
    MOVE_LEFT: 3,
    MOVE_RIGHT: 4,
    DROP_DOWN: 5
};

var DestroyEffects = {
    NONE: 1,
    ZOOM: 2,
    MOVE_LEFT: 3,
    MOVE_RIGHT: 4,
    FADE_OUT: 5
};

var BaseGui = cc.Layer.extend({

    ctor: function (jsonRes) {
        this._super();

        this._rootNode = null;
        this._centerNode = null;
        this.id = -1;

        this.appearEffect = AppearEffects.NONE;
        this.destroyEffect = DestroyEffects.NONE;

        this.isFog = false;
        this.fogLayer = null;

        this.touchEnabled = true;
        this.touchLayer = null;

        this.highlightLayer = null;

        this.preventTouchBehindGuiListener = null;
        this.preventTouchInGuiListener = null;
        this.keyBackListener = null;

        this.destroyWhenTouchOutOfBoundingBox = false;

        this.customEventList = [];
        this.exceptStandardizeScaleList = [];

        this.MAX_CHILDREN_DEPTH = 2;

        this.initJson(jsonRes);

        if (!this._rootNode) {
            this._rootNode = new cc.Node();
            this.addChild(this._rootNode);
        }
        this._centerNode = this._rootNode.getChildByName("center_node");

        this.syncChildrenInNode(this._rootNode);
        this.initEventListener();
        this.initKeyBackListener();
        this.setCascadeOpacityEnabled(true);
    },

    //standardizeWithCurrentScreen: function(objectList){
    //    //cc.log("standardizeWithCurrentScreen: " + this.getStandardScaleWithCurrentScreen());
    //    for (var i=0; i<objectList.length; i++){
    //        var currentChild = objectList[i];
    //        if (this.exceptStandardizeScaleList.indexOf(currentChild)==-1)
    //            currentChild.setScale(currentChild.getScale()*this.getStandardScaleWithCurrentScreen());
    //    }
    //},

    //getStandardScaleWithCurrentScreen: function(){
    //    var result = 1;
    //    var clientCf = fr.ClientConfig.getInstance();
    //    if (clientCf.isSupportThisDeviceScreen()){
    //        var frameSize = cc.view.getFrameSize();
    //        var ratio = frameSize.width/frameSize.height;
    //        if (ratio<=1){//portrait
    //            result = Math.min(1, (clientCf.getMaxSupportScreenRatio()/ratio)*0.85);
    //        }
    //        else{//landscape
    //            result = (ratio/clientCf.getMinSupportScreenRatio())*0.85;
    //        }
    //    }
    //    return result;
    //},

    onEnter: function () {
        this._super();
        //this.standardizeWithCurrentScreen(this._rootNode.getChildren());
        this.runAppearEffect();
    },

    initEventListener: function () {

        //init fog
        this.fogLayer = new cc.LayerColor(cc.color(0, 0, 0, 230));
        this.addExceptStandardizeScale(this.fogLayer);
        this.fogLayer.setVisible(this.isFog);
        this.addChild(this.fogLayer, -1);

        //using to prevent all touch of behind GUI
        this.preventTouchBehindGuiListener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function () {
                return true;
            }.bind(this),
            onTouchMoved: function () {
            },
            onTouchEnded: function (touch, event) {
                if (this.destroyWhenTouchOutOfBoundingBox)
                    this.destroy(this.destroyEffect);
            }.bind(this)
        });
        cc.eventManager.addListener(this.preventTouchBehindGuiListener, this);
        this.setFog(this.isFog);
    },

    initKeyBackListener: function () {
        this.keyBackListener = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (key, event) {
                if (key == cc.KEY.backspace || key == cc.KEY.back || key == cc.KEY.escape) {
                    this.onKeyBackClicked();
                }
            }.bind(this)
        });
        cc.eventManager.addEventListenerWithFixedPriority(this.keyBackListener, 1);
    },

    onKeyBackClicked: function () {
        //need override
    },

    initJson: function (jsonRes) {
        if (typeof jsonRes !== 'undefined') {
            var size = cc.director.getVisibleSize();
            var json = ccs.load(jsonRes);
            this._rootNode = json.node;
            //xu ly da man hinh
            this._rootNode.setContentSize(size);
            ccui.Helper.doLayout(this._rootNode);
            this.addChild(this._rootNode);
        }
    },

    setAppearEffect: function (appearEffect) {
        this.appearEffect = appearEffect;
    },

    runAppearEffect: function () {
        switch (this.appearEffect) {
            case AppearEffects.NONE:
                break;
            case AppearEffects.ZOOM:
                this.setScale(0.2);
                this.fogLayer.setScale(5);
                this.runAction(cc.scaleTo(0.3, 1).easing(cc.easeBackOut()));
                break;
            case AppearEffects.MOVE_LEFT:
                this.setPositionX(cc.winSize.width);
                this.runAction(cc.moveBy(0.2, -cc.winSize.width, 0));
                break;
            case AppearEffects.MOVE_RIGHT:
                this.setPositionX(-cc.winSize.width);
                this.runAction(cc.moveBy(0.2, cc.winSize.width, 0));
                break;
            case AppearEffects.DROP_DOWN:
                this.setPositionY(cc.winSize.height);
                this.runAction(cc.moveTo(1, 0, 0).easing(cc.easeBounceOut()));
        }
    },

    setTouchEnabled: function (enable) {
        if (enable == this.touchEnabled) {
            return;
        }
        this.touchEnabled = enable;
        if (!this.touchEnabled) {
            //using to prevent all touch of this GUI
            this.preventTouchInGuiListener = cc.EventListener.create({
                event: cc.EventListener.TOUCH_ONE_BY_ONE,
                swallowTouches: true,
                onTouchBegan: function () {
                    return true
                },
                onTouchMoved: function () {
                },
                onTouchEnded: function () {
                }
            });
            this.preventTouchInGuiListener.setEnabled(true);

            if (!this.touchLayer) {
                this.touchLayer = new cc.Layer();
                this.addChild(this.touchLayer, 9999);
            }
            cc.eventManager.addListener(this.preventTouchInGuiListener, this.touchLayer);
        } else {
            if (this.preventTouchInGuiListener) {
                cc.eventManager.removeListener(this.preventTouchInGuiListener);
                this.preventTouchInGuiListener = null;
            }
        }
    },

    setFog: function (isFog) {
        this.isFog = isFog;
        if (this.fogLayer) {
            this.fogLayer.setVisible(isFog);
            this.preventTouchBehindGuiListener.setEnabled(isFog);
        }
    },

    setHighlightLayer: function (visible, alpha) {
        if (!this.highlightLayer) {
            alpha = (alpha !== undefined) ? alpha : 120;
            this.highlightLayer = new cc.LayerColor(cc.color(0, 0, 0, alpha));
            this.addExceptStandardizeScale(this.highlightLayer);
            this.addChild(this.highlightLayer, BaseGui.HIGHLIGHT_LAYER_Z_ORDER);
        }
        this.highlightLayer.setVisible(visible);
    },

    setDestroyWhenTouchOutOfBoundingBox: function (enable) {
        this.destroyWhenTouchOutOfBoundingBox = enable;
    },

    destroy: function (destroyEffect) {

        this.destroyEffect = typeof destroyEffect !== 'undefined' ? destroyEffect : DestroyEffects.NONE;

        switch (this.destroyEffect) {
            case DestroyEffects.NONE:
                this.removeGui();
                break;
            case DestroyEffects.ZOOM:
                this.fogLayer.runAction(cc.fadeOut(0.4));
                this.runAction(cc.sequence(
                    cc.scaleTo(0.3, 0.3).easing(cc.easeBackIn()),
                    cc.callFunc(this.removeGui.bind(this))
                ));
                break;
            case DestroyEffects.MOVE_LEFT:
                this.runAction(cc.sequence(
                    cc.moveBy(0.2, -cc.winSize.width, 0),
                    cc.callFunc(this.removeGui.bind(this))
                ));
                break;
            case DestroyEffects.MOVE_RIGHT:
                this.runAction(cc.sequence(
                    cc.moveBy(0.2, cc.winSize.width, 0),
                    cc.callFunc(this.removeGui.bind(this))
                ));
                break;
            case DestroyEffects.FADE_OUT:
                this.runAction(cc.sequence(
                    cc.spawn(
                        cc.scaleTo(0.4, 2.0, 2.0),
                        cc.fadeOut(0.4)
                    ),
                    cc.callFunc(this.removeGui.bind(this))
                ));
                break;
        }
    },

    removeGui: function () {
        gv.guiMgr.removeGuiInList(this.id);
        cc.eventManager.removeListener(this.preventTouchBehindGuiListener);
        if (this.preventTouchInGuiListener)
            cc.eventManager.removeListener(this.preventTouchInGuiListener);
        cc.eventManager.removeListener(this.keyBackListener);
        this.removeAllCustomEvent();
        this.removeFromParent();
    },

    addChild: function (child, zOrder) {
        zOrder = typeof zOrder !== 'undefined' ? zOrder : child.getLocalZOrder();
        if (child === this._rootNode)
            this._super(child, zOrder);
        else {
            this._rootNode.addChild(child, zOrder);
            //this.standardizeWithCurrentScreen([child]);
        }
    },

    addCustomEvent: function (event) {
        this.customEventList.push(event);
    },

    removeAllCustomEvent: function () {
        for (var i = 0; i < this.customEventList.length; i++) {
            CustomEvent.removeEvent(this.customEventList[i]);
        }
        this.customEventList = [];
    },

    addExceptStandardizeScale: function (object) {
        this.exceptStandardizeScaleList.push(object);
    },

    _onTouchUIEvent: function (sender, type) {
        switch (type) {
            case ccui.Widget.TOUCH_BEGAN:
                this.onTouchUIBeganEvent(sender);
                break;
            case ccui.Widget.TOUCH_MOVED:
                this.onTouchUIMovedEvent(sender);
                break;
            case ccui.Widget.TOUCH_ENDED:
                this.onTouchUIEndEvent(sender);
                break;
            case ccui.Widget.TOUCH_CANCELED:
                this.onTouchUICancelEvent(sender);
                break;
        }
    },

    onTouchUIBeganEvent: function (sender) {
        // override me
    },

    onTouchUIMovedEvent: function (sender) {
        // override me
    },

    onTouchUIEndEvent: function (sender) {
        // override me
    },

    onTouchUICancelEvent: function (sender) {
        // override me
    },

    syncChildrenInNode: function (node) {
        var allChildren = node.getChildren();
        if (allChildren === null || allChildren.length == 0) return;

        var nameChild;
        for (var i = 0; i < allChildren.length; i++) {
            if (allChildren[i].width > this.MAX_CHILDREN_DEPTH) {
                this.MAX_CHILDREN_DEPTH = allChildren[i].width;
            }
            if (allChildren[i].height > this.MAX_CHILDREN_DEPTH) {
                this.MAX_CHILDREN_DEPTH = allChildren[i].height;
            }
            //nameChild = '_' + allChildren[i].getName();
            nameChild = allChildren[i].getName();
            //cc.log("_syncChildrenInNode",nameChild);
            if (nameChild in this && this[nameChild] === null) {
                this[nameChild] = allChildren[i];
                if (nameChild.indexOf("btn") != -1) {
                    this[nameChild].addTouchEventListener(this._onTouchUIEvent, this);
                }
                if (nameChild.indexOf("cbox") != -1) {
                    this[nameChild].addTouchEventListener(this._onTouchUIEvent, this);
                }
            }
            this.syncChildrenInNode(allChildren[i]);
        }
    }

});

BaseGui.TEXT_COLOR_BLACK = cc.color("#1A1A1A");
BaseGui.HIGHLIGHT_LAYER_Z_ORDER = 1000;

var BasePopup = BaseGui.extend({

    ctor: function (jsonRes) {
        this._super(jsonRes);
        this.setFog(true);
        this.setAppearEffect(AppearEffects.ZOOM);
        this.setDestroyWhenTouchOutOfBoundingBox(true);
    },

    destroy: function () {
        this._super(DestroyEffects.ZOOM);
    }
});

fr.Button = ccui.Button.extend({
    ctor: function (normalImage, selectedImage, disableImage, texType) {
        this._pressedActionEnabled = false;
        this._pressedColorEnabled = false;
        this._highlightActionEnabled = false;
        this._currentScaleX = 1;
        this._currentScaleY = 1;
        this._zoomScale = 1.1;
        this._zoomInActionTag = 24680;
        this._zoomOutActionTag = 13579;
        this._highlightActionTag = 12345;

        this._touchEventCallbackList = [];
        this._touchEventList = [];
        this._firstAddTouchEventListener = true;

        this._super(normalImage, selectedImage, disableImage, texType);
        this.normalImage = normalImage;
        this.selectedImage = selectedImage;
        this.disableImage = disableImage;

        this.initButton();
    },

    initButton: function () {
        this.setPressedActionEnabled(false);
        this.setPressedColorEnabled(true);
        this.addTouchEventListener(this.onButtonTouch, this);
        this.setCascadeColorEnabled(true);
    },

    onButtonTouch: function (sender, type) {
        switch (type) {
            case ccui.Widget.TOUCH_BEGAN:
                if (this._pressedActionEnabled) {
                    this.runZoomOutAction();
                }
                if (this._pressedColorEnabled) {
                    this.setColor(cc.color(166, 166, 166));
                }
                break;
            case ccui.Widget.TOUCH_MOVED:
                var location = this.convertToNodeSpace(sender.getTouchMovePosition());
                if (!cc.rectContainsPoint(cc.rect(0, 0, this.getContentSize().width, this.getContentSize().height), location)) {
                    if (this._pressedActionEnabled && !this.getActionByTag(this._zoomInActionTag)) {
                        this.runZoomInAction();
                    }
                    if (this._pressedColorEnabled) {
                        this.setColor(cc.color(255, 255, 255));
                    }
                } else {
                    if (this._pressedActionEnabled && !this.getActionByTag(this._zoomOutActionTag)) {
                        this.runZoomOutAction();
                    }
                    if (this._pressedColorEnabled) {
                        this.setColor(cc.color(166, 166, 166));
                    }
                }
                break;
            case ccui.Widget.TOUCH_ENDED:
            case ccui.Widget.TOUCH_CANCELED:
                if (this._pressedActionEnabled) {
                    this.runZoomInAction();
                }
                if (this._pressedColorEnabled) {
                    this.setColor(cc.color(255, 255, 255));
                }
                break;
        }
        this.dispatchTouchEvent(type);
    },

    dispatchTouchEvent: function (type) {
        for (var i = 0; i < this._touchEventCallbackList.length; i++) {
            var _touchEventCallback = this._touchEventCallbackList[i];
            _touchEventCallback(this, type);
        }

        for (var i = 0; i < this._touchEventList.length; i++) {
            var _touchEventSelector = this._touchEventList[i]._touchEventSelector;
            var _touchEventListener = this._touchEventList[i]._touchEventListener;
            if (_touchEventListener && _touchEventSelector)
                _touchEventSelector.call(_touchEventListener, this, type);

        }
    },

    addTouchEventListener: function (selector, target) {
        if (this._firstAddTouchEventListener) {
            this._super(selector, target);
            this._firstAddTouchEventListener = false;
        } else {
            if (target === undefined)
                this._touchEventCallbackList.push(selector);
            else {
                this._touchEventList.push({
                    _touchEventSelector: selector,
                    _touchEventListener: target
                });
            }
        }
    },

    runZoomInAction: function () {
        this.stopActionByTag(this._zoomInActionTag);
        this.stopActionByTag(this._zoomOutActionTag);
        this._zoomAction = cc.scaleTo(0.05, this._currentScaleX, this._currentScaleY);
        this._zoomAction.setTag(this._zoomInActionTag);
        this.runAction(this._zoomAction);
    },

    runZoomOutAction: function () {
        this.stopActionByTag(this._zoomInActionTag);
        this.stopActionByTag(this._zoomOutActionTag);
        this._zoomAction = cc.scaleTo(0.05, this._currentScaleX * this._zoomScale, this._currentScaleY * this._zoomScale);
        this._zoomAction.setTag(this._zoomOutActionTag);
        this.runAction(this._zoomAction);
    },

    setPressedActionEnabled: function (enable) {
        this._pressedActionEnabled = enable;
    },

    setPressedColorEnabled: function (enable) {
        this._pressedColorEnabled = enable;
    },

    setScaleX: function (scaleX) {
        this._super(scaleX);
        this._currentScaleX = scaleX;
    },

    setScaleY: function (scaleY) {
        this._super(scaleY);
        this._currentScaleY = scaleY;
    },

    setScale: function (scale) {
        this._super(scale);
        this._currentScaleX = scale;
        this._currentScaleY = scale;
    },

    setBright: function (isBright) {
        this._super(isBright);
        if (this.disableImage === undefined || this.disableImage == "") {
            if (isBright) {
                this.setGLProgramState(cc.GLProgramState.getOrCreateWithGLProgramName("ShaderPositionTextureColor_noMVP"));
                var children = this.getChildren();
                for (var i = 0; i < children.length; i++) {
                    children[i].setGLProgramState(cc.GLProgramState.getOrCreateWithGLProgramName("ShaderPositionTextureColor_noMVP"));
                }
            } else {
                this.setGLProgramState(cc.GLProgramState.getOrCreateWithGLProgramName("ShaderUIGrayScale"));
                var children = this.getChildren();
                for (var i = 0; i < children.length; i++) {
                    children[i].setGLProgramState(cc.GLProgramState.getOrCreateWithGLProgramName("ShaderUIGrayScale"));
                }
            }
        }
    },

    setEnableHighlightAction: function (enable) {
        if (this._highlightActionEnabled == enable) return;
        this._highlightActionEnabled = enable;
        if (enable) {
            var randomDelayTime = (Math.random() * 5) + 5;
            var highlightAction = cc.sequence(
                cc.delayTime(randomDelayTime),
                cc.scaleTo(0.3, this._currentScaleX * this._zoomScale, this._currentScaleY * this._zoomScale),
                cc.scaleTo(0.3, this._currentScaleX, this._currentScaleY)
            ).repeatForever();
            highlightAction.setTag(this._highlightActionTag);
            this.runAction(highlightAction);
        } else {
            this.stopActionByTag(this._highlightActionTag);
        }
    }
});

