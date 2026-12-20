export class ControlUtils {

    static create<K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, name: K, classid?: string, txt?: string): HTMLElementTagNameMap[K] {
        const e = document.createElement(name);
        if (classid) {
            e.setAttribute("class", classid);
        }
        parent.appendChild(e);
        if (txt) {
            e.textContent = txt;
        }
        return e;
    }

    static createDiv(parent: HTMLElement, classname?: string): HTMLDivElement {
        return ControlUtils.create(parent, "div", classname);
    }

    static createA(parent: HTMLElement, classname?: string, href?: string, txt?: string): HTMLAnchorElement {
        const a = ControlUtils.create(parent, "a", classname);
        if (href) {
            a.href = href;
        }
        if (txt) {
            a.textContent = txt;
        }
        return a;
    };

    static createButton(parent: HTMLElement, txt: string, action?: (b: HTMLButtonElement) => void, value?: string, classname?: string): HTMLButtonElement {
        if (!classname) {
            classname = "btn btn-primary my-1 me-2";
        }
        const b = ControlUtils.create(parent, "button", classname);
        b.type = "button";
        b.title = txt;
        b.textContent = txt;
        if (action) {
            b.addEventListener("click", e => action(b));
        }
        if (value) {
            b.value = value;
        }
        return b;
    }

    static createInputField(parent: HTMLElement, title: string, action?: (b: HTMLInputElement) => void, classname?: string, size?: number, maxlength?: number) {
        const input = ControlUtils.create(parent, "input", classname);
        input.title = title;
        input.setAttribute("type", "text");
        if (size) {
            input.setAttribute("size", size.toString());
        }
        if (maxlength) {
            input.setAttribute("maxlength", maxlength.toString());
        }
        if (action) {
            input.addEventListener("keyup", e => {
                e.preventDefault();
                if (e.code === 'Enter') {
                    action(input);
                }
                else if (e.keyCode === 13) {
                    action(input);
                }
            });
        }
        return input;
    }

    static removeAllChildren(parent: HTMLElement): void {
        const node: HTMLElement = parent;
        while (node.lastChild) {
            node.removeChild(node.lastChild);
        }
    }

    static isMobile = (): boolean => window.matchMedia('(max-width: 480px)').matches;

}
