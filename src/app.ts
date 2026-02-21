import "./style.css";
import { h, type VNode, type LooseVNode, type LooseVNodes } from "./vdom.ts";

const env = import.meta.env;

const API_URL = env.VITE_API_URL;
if (env.DEV) console.log("env:", JSON.stringify(env));


type Language = "en" | "ru" | "zh" | "fr";

type Input = {
    language: Language,
    text: string,
}

type BackendConfig = 
| { type: "dummy" }
| { type: "lingva", hostname: string }

type Context = {
    inputs: Input[],
    backend: BackendConfig,
    loading: boolean,
    translateTimeoutSec: number,
}

const backend = (text: string, src: Language, tgt: Language): Promise<string> => {
    const e = encodeURIComponent;
    switch (cx.backend.type) {
    case "dummy": return new Promise(resolve => resolve(src+tgt+text.toUpperCase()));
    case "lingva": return fetch(`https://${cx.backend.hostname}/api/v1/${e(src)}/${e(tgt)}/${e(text)}`)
        .then(r => r.json())
        .then(json => { 
            console.log(`https://${cx.backend.hostname}/api/v1/${e(src)}/${e(tgt)}/${e(text)}`, json);
            if (json.error) return "ERROR! "+json.error;
            return json.translation;
        })
        .catch(console.error)
        ;
    }
}

const zip = <A, B>(a: A[], b: B[]) => a.map((k, i) => [k, b[i]]);

let translatorTimer: number | undefined;
const updateTranslations = (source: Input, targets: Input[]) => {
    clearTimeout(translatorTimer);
    translatorTimer = setTimeout(() => {
        if (env.DEV) console.debug("translate", source);
        Promise.all(targets.map(target => backend(source.text, source.language, target.language)))
            .then(ts => zip(ts, targets).map(([t, target]) => t && (target.text = t)))
            .then(redraw)
        ;
    }, 1000*cx.translateTimeoutSec);
};
const render = () => h("div.inputs", [
    cx.inputs.map((input, i) =>
        h("div.input", [
            h("button.copy-input", {on: { click: e => navigator.clipboard.writeText(input.text) } }, "copy"),
            h("button.delete-input", {on: { click: e => {
                cx.inputs = cx.inputs.filter((_, j) => j !== i);
                redraw();
            } } }, "delete"),
            h("p.input-language", input.language),
            h("textarea.input-textarea", {
                props: {
                    value: input.text,
                },
                on: {
                    input: (e: any) => {
                        input.text = (e.target as HTMLTextAreaElement).value;
                        const targets = cx.inputs.filter((_, j) => j !== i);

                        if (input.text) 
                            /*async*/ updateTranslations(input, targets);
                    },
                    keydown: (e: KeyboardEvent) => {
                        input.text = (e.target as HTMLTextAreaElement).value;
                        const targets = cx.inputs.filter((_, j) => j !== i);

                        if (input.text && e.ctrlKey && e.key == "Enter") 
                            /*async*/ updateTranslations(input, targets);
                    }
                },
            })
        ]),
    ),
    cx.loading && "loading",
    //...
]);

const cx: Context = {
    inputs: [
        {language: "ru", text: ""},
        {language: "en", text: ""},
        {language: "zh", text: ""},
        {language: "fr", text: ""},
    ],
    loading: false,
    backend: {
        type: "lingva",
        hostname: "translate.plausibility.cloud",
    },
    translateTimeoutSec: 1,
};
(window as any).cx = cx;

import { init, classModule, propsModule, styleModule, attributesModule, eventListenersModule, fragment } from "snabbdom";

const patch = init([classModule, propsModule, attributesModule, styleModule, eventListenersModule]);
let vnode: VNode | null = null;
const redraw = () => {
    if (env.DEV) { console.count("redraw"); }
    vnode = patch(vnode || document.getElementById("app")!, render());
};

redraw();
