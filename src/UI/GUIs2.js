var GuiGamePad = BaseGui.extend({

    ctor: function (controller) {
        this.btnLeft = null;
        this.btnRight = null;
        this.btnUp = null;
        this.btnDown = null;

        this.btnA = null;
        this.btnB = null;
        this.btnAB = null;
        this.btnATurbo = null;
        this.btnBTurbo = null;

        this.btnMenu = null;

        this._super("res/GuiGamePad.json");

        this.controller = controller;

        this.initGui();
    },

    initGui: function () {

    },

    onTouchUIEndEvent: function (sender) {
        switch (sender) {
            case this.btnLeft:
                this.controller.onBtnLeftClicked();
                break;
            case this.btnRight:
                this.controller.onBtnRightClicked();
                break;
            case this.btnUp:
                this.controller.onBtnUpClicked();
                break;
            case this.btnDown:
                this.controller.onBtnDownClicked();
                break;
            case this.btnA:
            case this.btnATurbo:
                this.controller.onBtnAClicked();
                break;
            case this.btnB:
            case this.btnBTurbo:
                this.controller.onBtnBClicked();
                break;
            case this.btnAB:
                this.controller.onBtnABClicked();
                break;
            case this.btnMenu:
                this.controller.onBtnMenuClicked();
                break;


        }
    },
});

var GuiGameRun = BaseGui.extend({

    ctor: function () {
        this.pnGame = null;
        this.pnSelect = null;
        this.btnChar1 = null;
        this.btnChar2 = null;
        this.btnChar3 = null;
        this.btnChar4 = null;
        this.lbScore = null;
        this.lbLose = null;
        this.imgCloud = null;

        this._super("res/GuiGameRun.json");

        this.controller = null;
        this.selectedCharacterIdx = -1;
        this.score = 0;
        this.isLose = false;

        this.initGui();
    },

    initGui: function () {
        this.pnGame.setVisible(false);
        this.pnSelect.setVisible(true);
    },

    startGame: function () {
        this.pnGame.setVisible(true);
        this.pnSelect.setVisible(false);
        this.initCharacter();
        this.initPlatforms();
        this.initPipes();
        this.initClouds();

        gv.guiMgr.addGui(new GuiGamePad(this), GuiId.GAME_PAD, LayerId.LAYER_GUI);
    },

    initCharacter: function () {
        this.character = new cc.Sprite("res/game/run/" + this.selectedCharacterIdx + ".png");
        this.character.setAnchorPoint(0.5, 0);
        this.character.setPosition(300, 160);
        this.pnGame.addChild(this.character);
    },

    initPlatforms: function () {
        var platformPath = "res/game/run/platform.png";
        for (var i = 0; i < 10; i++) {
            var platform = new cc.Sprite(platformPath);
            platform.setPosition(platform.width * (i + 0.5), platform.height / 2);
            this.pnGame.addChild(platform);
        }
    },

    initPipes: function () {
        this.pipeList = [];

        this.startTime = 0;
        this.waitingTime = 0;
        this.scheduleUpdate();
    },

    initClouds: function () {
        this.imgCloud.runAction(cc.sequence(
            cc.moveBy(20, -this.pnGame.width - 100, 0),
            cc.callFunc(function () {
                this.imgCloud.setPositionX(this.pnGame.width + 100);
            }.bind(this))
        ).repeatForever());
    },

    update: function (dt) {
        if (Date.now() / 1000 - this.startTime >= this.waitingTime) {
            this.startTime = Date.now() / 1000;
            this.waitingTime = (Math.random() * 2) + 1;
            this.createPipe();
        }

        this.pipeList.forEach(function (pipe) {
            if (pipe.isVisible()) {
                pipe.setPositionX(pipe.getPositionX() - 10);
                if (pipe.getPositionX() < -pipe.width / 2) {
                    pipe.setVisible(false);
                    this.score++;
                }

                var charBox = cc.rect(this.character.x - 25, this.character.y, 50, 100);
                if (cc.rectIntersectsRect(charBox, pipe.getBoundingBox())) {
                    this.lbLose.setVisible(true);
                    this.isLose = true;
                    this.unscheduleUpdate();
                    this.character.stopAllActions();
                }
            }
        }.bind(this));

        this.lbScore.setString("Score: " + this.score);
    },

    createPipe: function () {
        cc.log("createPipe");
        var pipe = null;
        for (var i = 0; i < this.pipeList.length; i++) {
            if (!this.pipeList[i].isVisible()) {
                pipe = this.pipeList[i];
                pipe.setVisible(true);
                break;
            }
        }
        if (!pipe) {
            var pipePath = "res/game/run/pipe.png";
            pipe = new cc.Sprite(pipePath);
            this.pnGame.addChild(pipe);
            this.pipeList.push(pipe);
        }
        pipe.setPosition(this.pnGame.width + pipe.width / 2, 160 + pipe.height / 2);
        return pipe;
    },

    onTouchUIEndEvent: function (sender) {
        switch (sender) {
            case this.btnChar1:
                this.selectedCharacterIdx = 1;
                this.startGame();
                break;
            case this.btnChar2:
                this.selectedCharacterIdx = 2;
                this.startGame();
                break;
            case this.btnChar3:
                this.selectedCharacterIdx = 3;
                this.startGame();
                break;
            case this.btnChar4:
                this.selectedCharacterIdx = 4;
                this.startGame();
                break;
        }
    },

    jumpCharacter: function () {
        if (this.isLose || this.character.isJumping) return;

        this.character.isJumping = true;
        this.character.runAction(cc.sequence(
            cc.moveBy(0.5, 0, 400),
            cc.moveBy(0.5, 0, -400),
            cc.callFunc(function () {
                this.character.isJumping = false;
            }.bind(this))
        ));
    },

    onBtnLeftClicked: function () {
        if (this.isLose) return;
        this.character.setFlippedX(true);
    },
    onBtnRightClicked: function () {
        if (this.isLose) return;
        this.character.setFlippedX(false);
    },
    onBtnUpClicked: function () {

    },
    onBtnDownClicked: function () {

    },
    onBtnAClicked: function () {
        this.jumpCharacter();
    },
    onBtnBClicked: function () {
        this.jumpCharacter();
    },
    onBtnABClicked: function () {
        this.jumpCharacter();
    },
    onBtnMenuClicked: function () {
        this.destroy();
        gv.guiMgr.getGuiById(GuiId.GAME_PAD).destroy();
        UIUtils.addGameRun();
    }
});