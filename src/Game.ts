import "bootstrap/dist/css/bootstrap.min.css";
import "./Game.css";
import arrowDown from "./arrow-down-3.png";
import arrowUp from "./arrow-up-3.png";
import arrowLeft from "./arrow-left-3.png";
import arrowRight from "./arrow-right-3.png";
import helpImage from "./help.png";
import { BlockColor, BlockType, Point, State } from "./Types";
import { ControlUtils } from "./ControlUtils";
import { Block } from "./Blocks";
import { Playground } from "./Playground";
import { Levels } from "./Levels";
import { GameContext } from "./GameContext";
import { DropOneRowAction, GameAction, InitLevelAction, MoveBonusAction, NewBlockAction, StartScreenAction } from "./GameActions";
import { formatDate, getLanguage, initializeLocale, translate } from "./Localization";
import { getHelpText } from "./Help";
import { GamepadControls, GamepadReader, parseGamepadMappings, type GamepadAction, type GamepadMapping } from "./Gamepad";
import { GamepadSetup } from "./GamepadSetup";

type HighScoreEntry = {
    name: string;
    score: number;
    lines: number;
    level: number;
    created: string;
};

class Game {

    private version: string = APP_VERSION;

    private canvas?: HTMLCanvasElement;
    private scoreDiv?: HTMLDivElement;
    private levelDiv?: HTMLDivElement;
    private linesDiv?: HTMLDivElement;
    private gameOverDiv?: HTMLDivElement;
    private newGameButton?: HTMLButtonElement;
    private canvasNextBlock?: HTMLCanvasElement;
    private canvasStatistics?: HTMLCanvasElement;
    private remainingDiv?: HTMLDivElement;
    private helpDialog?: HTMLDialogElement;
    private gamepadSetup?: GamepadSetup;
    private gamepadControls!: GamepadControls;
    private gamepadMappings = new Map<string, GamepadMapping>();
    private gamepadKey?: string;
    private lastGamepadDirection: "left" | "right" = "left";
    private hasStarted = false;
    private readonly gamepadStorageKey = "tetris-arcade-gamepad-mappings";
    private readonly gamepadReader = new GamepadReader(
        () => Array.from(navigator.getGamepads?.() ?? []),
        error => console.warn("Unable to read gamepads", error),
    );
    private pausedBeforeHelp: boolean = false;

    // --- highscore

    private highScoreDiv?: HTMLElement;
    private addHighScoreDiv?: HTMLElement;
    private inputUsername?: HTMLInputElement;
    private highScores?: HighScoreEntry[];

    // --- state

    private gameAction?: GameAction;
    private gameContext?: GameContext;

    private isPaused: boolean = true;
    private blockTouchY?: number;

    private pixelPerField: number = 0;
    private borderWidth: number = 0;

    private lastActionTime?: DOMHighResTimeStamp;
    private lastActionElapsed: number = 0;

    private saveGamepadMapping(id: string, mapping: GamepadMapping | undefined): boolean {
        const updated = new Map(this.gamepadMappings);
        if (mapping) updated.set(id, mapping);
        else updated.delete(id);
        try {
            localStorage.setItem(this.gamepadStorageKey, JSON.stringify([...updated]));
        } catch (error) {
            console.error("Unable to save gamepad mapping", error);
            return false;
        }
        this.gamepadControls.setMapping(id, mapping);
        return true;
    }

    private setGamepadKey(key: string): void {
        const context = this.gameContext!;
        this.gamepadKey = key;
        context.keyPressed = key;
        context.canvasArrowUp = key === "ArrowUp";
        context.keyPressedMax = 100;
        context.keyPressedCount = context.keyPressedMax;
    }

    private clearGamepadKey(): void {
        if (this.gamepadKey && this.gameContext?.keyPressed === this.gamepadKey) {
            this.gameContext.keyPressed = undefined;
            if (this.gamepadKey === "ArrowUp") this.gameContext.canvasArrowUp = false;
        }
        this.gamepadKey = undefined;
    }

    private suspendGamepad(): void {
        this.gamepadControls.suspend();
        this.clearGamepadKey();
    }

    private onGamepadChange(action: GamepadAction, pressed: boolean): void {
        if (!pressed) {
            const key = action === "left" ? "ArrowLeft" : action === "right" ? "ArrowRight" : undefined;
            if (key && this.gamepadKey === key) {
                if (this.gameContext?.keyPressed === key) this.gameContext.keyPressed = undefined;
                this.gamepadKey = undefined;
            }
            return;
        }
        if (action === "pause") {
            if (this.isGameRunning()) {
                this.isPaused = !this.isPaused;
                this.suspendGamepad();
            }
            return;
        }
        if (action === "rotate" && !this.hasStarted && this.gameAction?.getState() === "STARTSCREEN") {
            this.render(new NewBlockAction());
            return;
        }
        const state = this.gameAction?.getState();
        if (this.isPaused || (state !== "MOVEDOWN" && state !== "SOFTDROP")) return;
        if (action === "left" || action === "right") this.lastGamepadDirection = action;
        const key = action === "left" ? "ArrowLeft" : action === "right" ? "ArrowRight" :
            action === "rotate" ? "ArrowUp" : "ArrowDown";
        this.setGamepadKey(key);
    }

    private restoreGamepadMovement(): void {
        if (this.isPaused || this.gameAction?.getState() !== "MOVEDOWN" || this.gameContext!.keyPressed) return;
        const preferred = this.lastGamepadDirection;
        const other = preferred === "left" ? "right" : "left";
        const direction = this.gamepadControls.isPressed(preferred) ? preferred :
            this.gamepadControls.isPressed(other) ? other : undefined;
        if (direction) this.setGamepadKey(direction === "left" ? "ArrowLeft" : "ArrowRight");
    }

    private static readonly BLOCK_COLORS = {
        "EMPTY": { center: "#000000", leftright: "#000000", top: "#000000", bottom: "#000000" },
        "BORDER": { center: "#787878", leftright: "#a1a2a1", top: "#d7d7d7", bottom: "#373737" },
        "ORANGE": { center: "#f0a000", leftright: "#d89000", top: "#fbe3b3", bottom: "#795000" },
        "BLUE": { center: "#0000f0", leftright: "#0000d8", top: "#b3b3fb", bottom: "#000078" },
        "YELLOW": { center: "#f0f000", leftright: "#d8d800", top: "#fbfbb3", bottom: "#787800" },
        "CYAN": { center: "#00f0f0", leftright: "#00d8d8", top: "#b3fbfb", bottom: "#007878" },
        "RED": { center: "#f00000", leftright: "#d80000", top: "#fbb3b3", bottom: "#780000" },
        "GREEN": { center: "#00f000", leftright: "#00d800", top: "#b3fbb3", bottom: "#007800" },
        "PURBLE": { center: "#a000f0", leftright: "#9000d8", top: "#e3b3fb", bottom: "#500078" },
        "RANDOMPOINT": { center: "#787878", leftright: "#a1a2a1", top: "#d7d7d7", bottom: "#373737" }
    };

    // --- drawing canvas

    private drawRect(ctx: CanvasRenderingContext2D, x: number, y: number, blockType: BlockType): void {
        const blockColor: BlockColor = Game.BLOCK_COLORS[blockType];

        ctx.fillStyle = blockColor.center;
        ctx.beginPath();
        ctx.fillRect(x + this.borderWidth, y + this.borderWidth, this.pixelPerField - this.borderWidth * 2, this.pixelPerField - this.borderWidth * 2);

        ctx.fillStyle = blockColor.top;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + this.borderWidth, y + this.borderWidth);
        ctx.lineTo(x + this.pixelPerField - this.borderWidth, y + this.borderWidth);
        ctx.lineTo(x + this.pixelPerField, y);
        ctx.fill();

        ctx.fillStyle = blockColor.bottom;
        ctx.beginPath();
        ctx.moveTo(x, y + this.pixelPerField);
        ctx.lineTo(x + this.borderWidth, y + this.pixelPerField - this.borderWidth);
        ctx.lineTo(x + this.pixelPerField - this.borderWidth, y + this.pixelPerField - this.borderWidth);
        ctx.lineTo(x + this.pixelPerField, y + this.pixelPerField);
        ctx.fill();

        ctx.fillStyle = blockColor.leftright;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + this.borderWidth, y + this.borderWidth);
        ctx.lineTo(x + this.borderWidth, y + this.pixelPerField - this.borderWidth);
        ctx.lineTo(x, y + this.pixelPerField);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(x + this.pixelPerField, y);
        ctx.lineTo(x + this.pixelPerField - this.borderWidth, y + this.borderWidth);
        ctx.lineTo(x + this.pixelPerField - this.borderWidth, y + this.pixelPerField - this.borderWidth);
        ctx.lineTo(x + this.pixelPerField, y + this.pixelPerField);
        ctx.fill();
    }

    private drawNextBlock(ctx: CanvasRenderingContext2D): void {
        const nextTetrisBlock: Block | undefined = this.gameContext!.nextBlock;
        if (nextTetrisBlock) {
            const points: Point[] = nextTetrisBlock.getRelativePoints(nextTetrisBlock.orientation);
            const xoff = -Math.min(...points.map(p => p.x));
            const yoff = -Math.min(...points.map(p => p.y));
            points.forEach(p => {
                const x: number = (p.x + xoff) * this.pixelPerField;
                const y: number = (p.y + yoff) * this.pixelPerField;
                this.drawRect(ctx, x, y, nextTetrisBlock.blockType);
            });
        }
    }

    private drawBlock(ctx: CanvasRenderingContext2D): void {
        this.gameContext!.clearPoints.forEach(p => {
            ctx.clearRect(p.x, p.y, this.pixelPerField, this.pixelPerField);
        });
        this.gameContext!.clearPoints = [];
        const offx: number = this.pixelPerField;
        const offy: number = offx;
        const tetrisBlock: Block | undefined = this.gameContext!.block;
        if (tetrisBlock) {
            const points: Point[] = tetrisBlock.getRelativePoints(tetrisBlock.orientation);
            points.forEach(p => {
                const x: number = offx + (tetrisBlock.x + p.x) * this.pixelPerField;
                const y: number = offy + (tetrisBlock.y + p.y) * this.pixelPerField;
                this.drawRect(ctx, x, y, tetrisBlock.blockType);
                this.gameContext!.clearPoints.push({ "x": x, "y": y });
            });
        }
    }

    private drawBorder(ctx: CanvasRenderingContext2D): void {
        const playground = this.gameContext!.playground;
        for (let y = 0; y <= this.pixelPerField * (playground.height + 1); y += this.pixelPerField) {
            this.drawRect(ctx, 0, y, "BORDER");
            this.drawRect(ctx, this.pixelPerField * (playground.width + 1), y, "BORDER");
        }
        for (let x = 1; x < this.pixelPerField * (playground.width + 1); x += this.pixelPerField) {
            this.drawRect(ctx, x, 0, "BORDER");
            this.drawRect(ctx, x, this.pixelPerField * (playground.height + 1), "BORDER");
        }
    }

    private drawPlayground(ctx: CanvasRenderingContext2D): void {
        const offx: number = this.pixelPerField;
        const offy: number = offx;
        ctx.clearRect(offx, offy, this.gameContext!.playground.width * this.pixelPerField, this.gameContext!.playground.height * this.pixelPerField);
        for (let y: number = 0; y < this.gameContext!.playground.height; y++) {
            for (let x: number = 0; x < this.gameContext!.playground.width; x++) {
                const blockType: BlockType = this.gameContext!.playground.getBlockType(x, y);
                if (blockType != "EMPTY") {
                    const xrect: number = offx + x * this.pixelPerField;
                    const yrect: number = offy + y * this.pixelPerField;
                    this.drawRect(ctx, xrect, yrect, blockType);
                    if (blockType === "RANDOMPOINT") {
                        this.drawRandomPoint(ctx, xrect, yrect);
                    }
                }
            }
        }
    }

    private drawRandomPoint(ctx: CanvasRenderingContext2D, xrect: number, yrect: number): void {
        const xgray: number = xrect + this.borderWidth;
        const ygray: number = yrect + this.borderWidth;
        const wgray: number = this.pixelPerField - 2 * this.borderWidth;
        const hgray: number = this.pixelPerField - 2 * this.borderWidth;
        const lineargradient: CanvasGradient = ctx.createLinearGradient(xgray, ygray, xgray, ygray + hgray);
        lineargradient.addColorStop(0, "white");
        lineargradient.addColorStop(1, "black");
        ctx.fillStyle = lineargradient;
        ctx.beginPath();
        ctx.fillRect(xgray, ygray, wgray, hgray);
    }

    private drawBonus(ctx: CanvasRenderingContext2D): void {
        if (this.gameAction!.getState() !== "MOVEBONUS") {
            return;
        }
        const moveBonusAction: MoveBonusAction = this.gameAction as MoveBonusAction;
        const offx: number = this.pixelPerField;
        const offy: number = offx;
        const x: number = offx;
        const y: number = offy + moveBonusAction.bonusY * this.pixelPerField;
        const w: number = this.gameContext!.playground.width * this.pixelPerField;
        const h: number = this.pixelPerField;
        const lineargradient: CanvasGradient = ctx.createLinearGradient(x, y, x, y + h);
        lineargradient.addColorStop(0, "white");
        lineargradient.addColorStop(1, "black");
        ctx.fillStyle = lineargradient;
        ctx.beginPath();
        ctx.fillRect(x, y, w, h);
    }

    private drawDropRow(ctx: CanvasRenderingContext2D): void {
        if (this.gameAction!.getState() !== "DROPONEROW" && this.gameAction!.getState() !== "DROPONEROW_MOVEBONUS") {
            return;
        }
        const dropOneRowAction: DropOneRowAction = this.gameAction as DropOneRowAction;
        const c = dropOneRowAction.animateColor; 
        if (c >= 0) {
            const offx: number = this.pixelPerField;
            const offy: number = offx;
            this.gameContext!.playground.scroll.forEach(row => {
                const x = offx;
                const y = offy + row * this.pixelPerField;
                const w = this.gameContext!.playground.width * this.pixelPerField;
                const h = this.pixelPerField;
                ctx.fillStyle = `rgb(${c},${c},${c})`;
                ctx.fillRect(x, y, w, h);
            });
        }
    }

    private drawStatistics(): void {
        const ctx: CanvasRenderingContext2D = this.canvasStatistics!.getContext("2d")!;
        ctx.clearRect(0, 0, this.canvasStatistics!.width, this.canvasStatistics!.height);
        const w: number = Math.floor(this.canvasStatistics!.width / Playground.COLORS.length);
        const inc: number = 30;
        let diff: number = 0;
        for (let elem of this.gameContext!.statistic) {
            const h = elem[1] * inc;
            const y = this.canvasStatistics!.height - h;
            if (y < diff) {
                diff = y;
            }
        }
        let scale: number = 1;
        if (diff < 0) {
            scale = (this.canvasStatistics!.height) / (this.canvasStatistics!.height + Math.abs(diff));
        }
        let colCnt = 0;
        for (let col of Playground.COLORS) {
            const cnt:number | undefined = this.gameContext!.statistic.get(col);
            if (cnt) {
                const h: number = cnt * inc * scale;
                const x: number = colCnt * w + this.borderWidth;
                const y: number = this.canvasStatistics!.height - h;
                ctx.fillStyle = Game.BLOCK_COLORS[col].center;
                ctx.fillRect(x, y, w - 2 * this.borderWidth, h);
            }
            colCnt++;
        }
    }

    private draw(): void {
        window.requestAnimationFrame(() => this.draw());
        const gamepads = this.gamepadReader.poll();
        const focused = document.hasFocus() && !document.hidden;
        this.gamepadSetup?.poll(gamepads, focused);
        const now: DOMHighResTimeStamp = performance.now();
        if (this.lastActionTime == undefined) {
            this.lastActionTime = now;
            this.lastActionElapsed = 0;
            return;
        }
        this.lastActionElapsed += now - this.lastActionTime;
        this.lastActionTime = now;
        while (this.lastActionElapsed > 16.66) {
            const target = document.activeElement;
            const editing = target instanceof HTMLElement &&
                (target.isContentEditable || !!target.closest("input, textarea, select"));
            const enabled = focused && !this.helpDialog && !editing;
            this.gamepadControls.poll(gamepads, enabled);
            if (!enabled) this.clearGamepadKey();
            this.restoreGamepadMovement();
            this.actionAndDraw();
            this.lastActionElapsed -= 16.66;
        }
    }

    private actionAndDraw(): void {
        if (this.isPaused || !this.gameContext || !this.gameAction) {
            return;
        }
        this.gameAction = this.gameAction.execute(this.gameContext);
        const ctx: CanvasRenderingContext2D = this.canvas!.getContext("2d")!;
        if (this.gameContext.dirtyBorder) {
            this.drawBorder(ctx);
            this.gameContext.dirtyBorder = false;
        }
        if (this.gameContext.dirtyPlayground && this.gameContext.playground) {
            this.drawPlayground(ctx);
            this.gameContext.dirtyPlayground = false;
        }
        if (this.gameContext.dirtyBlock && this.gameContext.block) {
            this.drawBlock(ctx);
            this.gameContext.dirtyBlock = false;
        }
        if (this.gameContext.dirtyBonus) {
            this.drawBonus(ctx);
            this.gameContext.dirtyBonus = false;
        }
        if (this.gameContext.dirtyDropRow) {
            this.drawDropRow(ctx);
            this.gameContext.dirtyDropRow = false;
        }
        if (this.gameContext.dirtyNextBlock && this.gameContext.nextBlock) {
            const ctxnext: CanvasRenderingContext2D = this.canvasNextBlock!.getContext("2d")!;
            ctxnext.clearRect(0, 0, this.canvasNextBlock!.width, this.canvasNextBlock!.height);
            this.drawNextBlock(ctxnext);
            this.gameContext.dirtyNextBlock = false;
        }
        if (this.gameContext.dirtyInfo) {
            this.levelDiv!.textContent = translate("INFO_LEVEL_1", this.gameContext.level + 1);
            this.scoreDiv!.textContent = translate("INFO_SCORE_1", this.gameContext.score);
            this.linesDiv!.textContent = translate("INFO_LINES_1", this.gameContext.lines);
            this.remainingDiv!.textContent = this.gameContext.remainingLines > 0 ? translate("ARCADE_REMAINING", this.gameContext.remainingLines) : "";
            if (this.gameAction.getState() == "GAMEOVER") {
                this.gameOverDiv!.textContent = translate("INFO_GAME_OVER");
                this.gameOverDiv!.style.visibility = "visible";
                this.newGameButton!.style.visibility = "visible";
                this.showHighscoresAsync();
            }
            else if (this.gameAction.getState() == "MOVEBONUS") {
                this.remainingDiv!.textContent = translate("ARCADE_CONGRATS");
            }
            this.gameContext.dirtyInfo = false;
        }
        if (this.gameContext.dirtyStatistics) {
            this.drawStatistics();
            this.gameContext.dirtyStatistics = false;
        }        
    }

    // --- rendering HTML elements

    private updateHelp(show: boolean): void {
        if (!show && this.helpDialog) {
            this.helpDialog.close();
            this.helpDialog.remove();
            this.helpDialog = undefined;
            this.gamepadSetup = undefined;
            this.isPaused = this.pausedBeforeHelp;
        } else if (show && !this.helpDialog) {
            this.pausedBeforeHelp = this.isPaused;
            this.isPaused = true;
            this.suspendGamepad();
            this.gameContext!.keyPressed = undefined;
            this.gameContext!.canvasArrowUp = false;
            this.blockTouchY = undefined;

            const dialog = ControlUtils.create(document.body, "dialog", "help-dialog col-11 col-md-8 col-lg-6 border-0 rounded bg-body text-body");
            this.helpDialog = dialog;
            dialog.setAttribute("aria-label", translate("BUTTON_HELP"));
            dialog.addEventListener("cancel", event => {
                event.preventDefault();
                this.updateHelp(false);
            });
            dialog.addEventListener("keydown", event => {
                if (event.key === "Escape") {
                    event.preventDefault();
                    event.stopPropagation();
                    this.updateHelp(false);
                }
            });
            const header = ControlUtils.createDiv(dialog, "help-dialog-header d-flex align-items-center justify-content-between gap-2");
            ControlUtils.create(header, "h2", "h5 mb-0", translate("BUTTON_HELP"));
            const closeButton = ControlUtils.createButton(header, "", () => this.updateHelp(false), undefined, "btn-close");
            const isGerman = getLanguage() === "de";
            const closeLabel = isGerman ? "Hilfe schließen" : "Close help";
            closeButton.setAttribute("aria-label", closeLabel);
            closeButton.title = closeLabel;
            const body = ControlUtils.createDiv(dialog, "help-dialog-body");
            const content = ControlUtils.createDiv(body, "text-break");
            content.innerHTML = getHelpText(getLanguage());
            const setup = ControlUtils.create(body, "section");
            this.gamepadSetup = new GamepadSetup(setup, getLanguage(),
                (id, mapping) => this.saveGamepadMapping(id, mapping), id => this.gamepadMappings.has(id));
            ControlUtils.create(body, "p", "small text-body-secondary mt-3 mb-2",
                `Copyright 2024-2027 ${translate("COPYRIGHT")}`);
            ControlUtils.create(body, "small", "d-block text-body-secondary", `Tetris Arcade v${this.version}`);
            const footer = ControlUtils.createDiv(dialog, "help-dialog-footer");
            ControlUtils.createButton(footer, isGerman ? "Schließen" : "Close", () => this.updateHelp(false), undefined, "btn btn-secondary");
            dialog.showModal();
            closeButton.focus();
        }
    }

    private renderHelp(parent: HTMLElement): void {
        const button = ControlUtils.createButton(parent, "", () => this.updateHelp(true), undefined, "help-button btn p-0 border-0 bg-transparent");
        button.setAttribute("aria-label", translate("BUTTON_HELP"));
        button.title = translate("BUTTON_HELP");
        const image = ControlUtils.create(button, "img");
        image.src = helpImage;
        image.width = 24;
        image.height = 24;
        image.alt = "";
    }

    private createImage(parent: HTMLElement, url: string, size: number, action: string, title: string): void {
        const img: HTMLImageElement = ControlUtils.create(parent, "img") as HTMLImageElement;
        if (title) {
            img.title = title;
            img.alt = title;
        }
        img.src = url;
        img.height = size;
        img.width = size;
        img.addEventListener("mousedown", e => {
            e.preventDefault();
            this.gamepadKey = undefined;
            this.gameContext!.keyPressed = action;
            this.gameContext!.keyPressedMax = 100;
            this.gameContext!.keyPressedCount = this.gameContext!.keyPressedMax;
        });
        img.addEventListener("mouseup", e => {
            e.preventDefault();
            if (!this.gamepadKey) this.gameContext!.keyPressed = undefined;
        });
        img.addEventListener("touchstart", e => {
            e.preventDefault();
            this.gamepadKey = undefined;
            this.gameContext!.keyPressed = action;
            this.gameContext!.keyPressedMax = 100;
            this.gameContext!.keyPressedCount = this.gameContext!.keyPressedMax;
        });
        img.addEventListener("touchend", e => {
            e.preventDefault();
            if (!this.gamepadKey) this.gameContext!.keyPressed = undefined;
        });
        img.addEventListener("touchcancel", e => {
            e.preventDefault();
            if (!this.gamepadKey) this.gameContext!.keyPressed = undefined;
        });
    }

    private onCanvasTouchStart(e: TouchEvent): void {
        e.preventDefault();
        const canvas: HTMLCanvasElement = document.querySelector(".playground") as HTMLCanvasElement;
        const touches: TouchList = e.changedTouches;
        const tetrisBlock: Block | undefined = this.gameContext!.block;
        if (touches.length === 1 && this.isGameRunning() && tetrisBlock) {
            this.gamepadKey = undefined;
            const touch: Touch = touches[0];
            const rect: DOMRect = canvas.getBoundingClientRect();
            const tx: number = touch.clientX - rect.x;
            const ty: number = touch.clientY - rect.y;
            const offx: number = this.pixelPerField;
            const offy: number = offx;
            const points: Point[] = tetrisBlock.getRelativePoints(tetrisBlock.orientation);
            let pminx: number = Number.MAX_SAFE_INTEGER,
                pminy: number = Number.MAX_SAFE_INTEGER,
                pmaxx: number = 0,
                pmaxy: number = 0;
            points.forEach(p => {
                const x: number = offx + (tetrisBlock.x + p.x) * this.pixelPerField;
                const y: number = offy + (tetrisBlock.y + p.y) * this.pixelPerField;
                pminx = Math.min(x, pminx);
                pmaxx = Math.max(x, pmaxx);
                pminy = Math.min(y, pminy);
                pmaxy = Math.max(y, pmaxy);
            });
            this.gameContext!.keyPressed = undefined;
            this.blockTouchY = undefined;
            if (tx >= pminx - this.pixelPerField && tx <= pmaxx + 2 * this.pixelPerField &&
                ty >= pminy - this.pixelPerField && ty <= pmaxy + 2 * this.pixelPerField) {
                this.blockTouchY = touch.clientY;
            }
            else if (tx < pminx) {
                this.gameContext!.keyPressed = "ArrowLeft";
            }
            else if (tx > pmaxx + this.pixelPerField) {
                this.gameContext!.keyPressed = "ArrowRight";
            }
            if (this.gameContext!.keyPressed) {
                this.gameContext!.keyPressedMax = 100;
                this.gameContext!.keyPressedCount = this.gameContext!.keyPressedMax;
            }
        }
    }

    private onCanvasTouchEnd(e: TouchEvent): void {
        e.preventDefault();
        if (this.gamepadKey && this.blockTouchY === undefined) return;
        this.gamepadKey = undefined;
        this.gameContext!.keyPressed = undefined;
        const touches: TouchList = e.changedTouches;
        if (this.blockTouchY && this.blockTouchY > 0 && touches.length === 1 && this.isGameRunning()) {
            const touch: Touch = touches[0];
            const diff: number = touch.clientY - this.blockTouchY;
            if (diff < this.pixelPerField) {
                this.gameContext!.keyPressed = "ArrowUp";
                this.gameContext!.canvasArrowUp = true;
            }
            else if (diff > 3 * this.pixelPerField) {
                this.gameContext!.keyPressed = "ArrowDown";
            }
            if (this.gameContext!.keyPressed) {
                this.gameContext!.keyPressedMax = 100;
                this.gameContext!.keyPressedCount = this.gameContext!.keyPressedMax;
            }
        }
        this.blockTouchY = undefined;
    }

    private renderTetris(parent: HTMLElement): void {
        const info: HTMLDivElement = ControlUtils.createDiv(parent, "info");
        this.levelDiv = ControlUtils.createDiv(info);
        this.levelDiv.textContent = translate("INFO_LEVEL_1", this.gameContext!.level + 1);
        this.scoreDiv = ControlUtils.createDiv(info);
        this.scoreDiv.textContent = translate("INFO_SCORE_1", this.gameContext!.score);
        this.linesDiv = ControlUtils.createDiv(info);
        this.linesDiv.textContent = translate("INFO_LINES_1", this.gameContext!.lines);

        this.gameOverDiv = ControlUtils.createDiv(parent, "gameover bg-dark text-body border border-secondary rounded p-2");
        this.gameOverDiv.style.visibility = "hidden";

        this.canvas = ControlUtils.create(parent, "canvas", "playground") as HTMLCanvasElement;
        this.canvas.width = this.pixelPerField * (this.gameContext!.playground.width + 2);
        this.canvas.height = this.pixelPerField * (this.gameContext!.playground.height + 2);

        this.canvas.addEventListener("touchstart", (e: TouchEvent) => this.onCanvasTouchStart(e), { passive: false });
        this.canvas.addEventListener("touchend", (e: TouchEvent) => this.onCanvasTouchEnd(e), { passive: false });
        this.canvas.addEventListener("touchcancel", (e: TouchEvent) => this.onCanvasTouchEnd(e), { passive: false });
        this.canvas.addEventListener("touchmove", (e: TouchEvent) => e.preventDefault(), { passive: false });

        this.canvasNextBlock = ControlUtils.create(info, "canvas", "nextblock") as HTMLCanvasElement;
        this.canvasNextBlock.width = this.pixelPerField * 4;
        this.canvasNextBlock.height = this.pixelPerField * 2;

        const controls = ControlUtils.createDiv(info, "controls");
        const arrowDivLeft: HTMLDivElement = ControlUtils.createDiv(controls, "arrow-left border border-success rounded");
        this.createImage(arrowDivLeft, arrowLeft, 32, "ArrowLeft", translate("BUTTON_LEFT"));
        const arrowDivRight: HTMLDivElement = ControlUtils.createDiv(controls, "arrow-right border border-success rounded");
        this.createImage(arrowDivRight, arrowRight, 32, "ArrowRight", translate("BUTTON_RIGHT"));
        const arrowDivUp: HTMLDivElement = ControlUtils.createDiv(controls, "arrow-up border border-success rounded");
        this.createImage(arrowDivUp, arrowUp, 32, "ArrowUp", translate("BUTTON_ROTATE"));
        const arrowDivDown: HTMLDivElement = ControlUtils.createDiv(controls, "arrow-down border border-success rounded");
        this.createImage(arrowDivDown, arrowDown, 32, "ArrowDown", translate("BUTTON_DROP"));

        this.newGameButton = ControlUtils.createButton(info, translate("BUTTON_NEW_GAME"), () => { this.render(new NewBlockAction()); }, "newgame", "newgame btn btn-primary");
        this.newGameButton.style.visibility = "hidden";

        const remainingDivInfo: HTMLDivElement = ControlUtils.createDiv(info, "remainingInfo");
        this.remainingDiv = ControlUtils.createDiv(remainingDivInfo);

        this.canvasStatistics = ControlUtils.create(info, "canvas", "statistics");
    }

    private render(startGameAction: GameAction): void {

        if (startGameAction.getState() !== "STARTSCREEN") this.hasStarted = true;
        this.gamepadKey = undefined;
        this.isPaused = startGameAction.getState() === "NEWBLOCK";

        this.gameAction = startGameAction;

        this.gameContext = {
            playground: new Playground(10, 20),

            block: undefined,
            nextBlock: undefined,
            nextRandomPoint: undefined,
            nextRandomRow: undefined,

            clearPoints: [],

            keyPressed: undefined,
            keyPressedCount: 0,
            keyPressedMax: 100,
            canvasArrowUp: false,

            dirtyBlock: true,
            dirtyBonus: true,
            dirtyDropRow: true,
            dirtyBorder: true,
            dirtyInfo: true,
            dirtyNextBlock: true,
            dirtyPlayground: true,
            dirtyStatistics: true,

            level: 0,
            lines: 0,
            score: 0,
            remainingLines: 0,

            statistic: new Map<BlockType, number>()
        };

        ControlUtils.removeAllChildren(document.body);
        const mainDiv: HTMLDivElement = ControlUtils.createDiv(document.body, "wrap-body");
        this.renderTetris(mainDiv);

        const footer = ControlUtils.createDiv(mainDiv, "game-footer");
        this.renderHelp(footer);

        if (this.gameAction.getState() === "STARTSCREEN") {
            this.showStartScreen();
        }
        else {
            this.gameContext.remainingLines = Levels.getRemaingLines(0);
        }

        this.isPaused = false;
        this.renderHighScoresAsync(mainDiv);
    }

    private showStartScreen(): void {
        this.newGameButton!.style.visibility = "visible";
        this.gameContext!.dirtyPlayground = true;
        this.gameContext!.dirtyNextBlock = true;
    }

    private renderInit(): void {
        this.render(new StartScreenAction());
        window.requestAnimationFrame(() => this.draw());
    }

    // --- initialization

    private isGameRunning(): boolean {
        return this.gameAction!.getState() != "GAMEOVER" && this.gameAction!.getState() != "STARTSCREEN";
    }

    private initKeyDownEvent(): void {
        document.addEventListener("keydown", e => {
            if (this.ignoreKeyboardEvent(e)) return;
            if (this.isGameRunning()) {
                this.gamepadKey = undefined;
                if (e.key.startsWith("Arrow")) {
                    e.preventDefault();
                }
                if (this.gameContext!.keyPressed != e.key) {
                    this.gameContext!.keyPressed = e.key;
                    this.gameContext!.keyPressedMax = 100;
                    this.gameContext!.keyPressedCount = this.gameContext!.keyPressedMax;
                }
            }
        });
        document.addEventListener("keyup", (e) => {
            if (this.ignoreKeyboardEvent(e)) return;
            if (e.key === "h") {
                this.updateHelp(true);
                return;
            }
            if (this.isGameRunning()) {
                if (e.key.startsWith("Arrow")) {
                    e.preventDefault();
                }
                if (e.key == "l") {
                    this.gameContext!.level += 1;
                    this.gameContext!.score = 0;
                    this.gameContext!.lines = 0;
                    this.gameAction = new InitLevelAction(0);
                }
                if (!this.gamepadKey) this.gameContext!.keyPressed = undefined;
            }
            if (e.key === "p" && this.isGameRunning()) {
                this.isPaused = !this.isPaused;
                this.suspendGamepad();
            }
        });
    }

    private ignoreKeyboardEvent(event: KeyboardEvent): boolean {
        const target = event.target;
        return !!this.helpDialog || target instanceof HTMLElement &&
            (target.isContentEditable || !!target.closest("input, textarea, select"));
    }

    // --- highscore handling
    
    private async showHighscoresAsync(): Promise<void> {
        const resp: Response = await window.fetch("/api/tstetris/highscore");
        if (resp.ok) {
            const json = await resp.json();
            this.highScores = json as HighScoreEntry[];
            if (this.gameContext!.score > 0 && (this.highScores.length < 10 || this.highScores[9].score < this.gameContext!.score)) {
                this.addHighScoreDiv!.style.visibility = "visible";
                this.inputUsername!.focus();
            }
            else {
                this.highScoreDiv!.style.visibility = this.highScores.length > 0 ? "visible" : "hidden";
            }
        }
    }

    private async addHighScoreAsync(): Promise<void> {
        const name = this.inputUsername!.value.trim();
        if (name.length > 0) {
            const requestInit: RequestInit = {
                method: "POST",
                headers: {
                    "Accept": "application/json",
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    "Name": name,
                    "Score": this.gameContext!.score,
                    "Lines": this.gameContext!.lines,
                    "Level": this.gameContext!.level
                })
            };
            const resp: Response = await window.fetch("/api/tstetris/highscore", requestInit);
            if (resp.ok) {
                this.addHighScoreDiv!.style.visibility = "hidden";
                await this.renderHighScoreEntriesAsync();
            }
        }
        this.highScoreDiv!.style.visibility = this.highScores!.length > 0 ? "visible" : "hidden";
    }

    private async renderHighScoresAsync(parent: HTMLElement): Promise<void> {
        this.highScoreDiv = ControlUtils.createDiv(parent, "highscores bg-dark text-body border border-secondary rounded p-2");
        this.highScoreDiv.style.visibility = "hidden";
        this.addHighScoreDiv = ControlUtils.createDiv(parent, "addhighscore bg-dark text-body border border-secondary rounded p-2");
        this.addHighScoreDiv.style.visibility = "hidden";
        const msgDiv: HTMLDivElement = ControlUtils.createDiv(this.addHighScoreDiv, "mb-2");
        msgDiv.textContent = translate("ARCADE_CONGRATS");
        this.inputUsername = ControlUtils.createInputField(this.addHighScoreDiv, translate("TEXT_NAME"), () => this.addHighScoreAsync(), "form-control form-control-sm username-input", 10, 10);
        this.inputUsername.setAttribute("aria-label", translate("TEXT_NAME"));
        this.inputUsername.placeholder = translate("TEXT_NAME");
        await this.renderHighScoreEntriesAsync();
    }

    private async renderHighScoreEntriesAsync(): Promise<void> {
        ControlUtils.removeAllChildren(this.highScoreDiv!);
        this.highScoreDiv!.style.visibility = "hidden";
        const resp: Response = await window.fetch("/api/tstetris/highscore");
        if (resp.ok) {
            const json = await resp.json();
            this.highScores = json as HighScoreEntry[];
            let pos: number = 1;
            this.highScores.forEach(hs => {
                const e: HTMLDivElement = ControlUtils.createDiv(this.highScoreDiv!, "highscore border-bottom border-secondary");
                e.textContent = `${pos}. ${hs.name} - ${hs.score}`;
                const lstr = translate(hs.lines === 1 ? "TEXT_LINE" : "TEXT_LINES");
                const dstr = formatDate(hs.created);
                e.title = translate("INFO_HIGHSCORE_1_2_3_4_5", hs.score, hs.level + 1, hs.lines, lstr, dstr);
                pos++;
            });
            const state: State = this.gameAction!.getState();
            if (this.highScores.length > 0 && (state === "STARTSCREEN" || state === "GAMEOVER")) {
                this.highScoreDiv!.style.visibility = "visible";
            }
        }
    }

    // --- public API

    init(): void  {
        try {
            const stored = localStorage.getItem(this.gamepadStorageKey);
            if (stored !== null) this.gamepadMappings = parseGamepadMappings(stored);
        } catch (error) {
            console.warn("Unable to load gamepad mappings", error);
        }
        this.gamepadControls = new GamepadControls((action, pressed) => this.onGamepadChange(action, pressed), this.gamepadMappings);
        window.addEventListener("blur", () => this.suspendGamepad());
        document.addEventListener("visibilitychange", () => {
            this.lastActionTime = undefined;
            this.lastActionElapsed = 0;
            if (document.hidden) this.suspendGamepad();
        });
        if (ControlUtils.isMobile()) {
            this.pixelPerField = 18;
            this.borderWidth = 2;
        }
        else {
            this.pixelPerField = 24;
            this.borderWidth = 3;
        }
        this.initKeyDownEvent();
        this.renderInit();
    }

}

// --- window loaded event

const game: Game = new Game();

window.onload = () => {
    void initializeLocale()
        .then(() => game.init())
        .catch(error => {
            console.error("Tetris Arcade initialization failed:", error);
            const message = ControlUtils.create(document.body, "p", "alert alert-danger m-3", `Tetris Arcade could not start: ${String(error)}`);
            message.setAttribute("role", "alert");
        });
};

