// ==========================================
// ELEMENTOS HTML
// ==========================================

const logoName = document.getElementById("logoName");
const logoColor = document.getElementById("logoColor");
const logoSize = document.getElementById("logoSize");
const logoFont = document.getElementById("logoFont");

const textProperties = document.getElementById("textProperties");
const textColor = document.getElementById("textColor");
const textSize = document.getElementById("textSize");
const textFont = document.getElementById("textFont");
const textAlign = document.getElementById("textAlign");
const textContent = document.getElementById("textContent");
const duplicateTextButton = document.getElementById("duplicateText");
const textWeight = document.getElementById("textWeight");
const textItalic = document.getElementById("textItalic");
const textSpacing = document.getElementById("textSpacing");
const textSpacingValue = document.getElementById("textSpacingValue");
const textLineHeight = document.getElementById("textLineHeight");
const textLineHeightValue = document.getElementById("textLineHeightValue");
const addTextButton = document.getElementById("addTextButton");
const layersList = document.getElementById("layersList");
const zoomRange = document.getElementById("zoomRange");
const zoomValue = document.getElementById("zoomValue");

const logoPreview = document.getElementById("logoPreview");
const canvas = document.getElementById("canvas");

// Caixa de seleção e alças de redimensionamento
const selectionBox = document.createElement("div");
selectionBox.className = "selection-box";
selectionBox.hidden = true;
["nw", "n", "ne", "e", "se", "s", "sw", "w"].forEach(function(direction) {
    const handle = document.createElement("button");
    handle.type = "button";
    handle.className = "resize-handle resize-" + direction;
    handle.dataset.resize = direction;
    handle.setAttribute("aria-label", "Redimensionar elemento");
    selectionBox.appendChild(handle);
});
canvas.appendChild(selectionBox);

const deleteButton = document.getElementById("deleteShape");
const commonProperties = document.getElementById("commonProperties");
const multiProperties = document.getElementById("multiProperties");
const multiTitle = document.getElementById("multiTitle");
const shapeX = document.getElementById("shapeX");
const shapeY = document.getElementById("shapeY");
const shapeOpacity = document.getElementById("shapeOpacity");
const opacityValue = document.getElementById("opacityValue");
const lockShapeButton = document.getElementById("lockShape");
const lockGroupButton = document.getElementById("lockGroup");
const duplicateGroupButton = document.getElementById("duplicateGroup");
const deleteGroupButton = document.getElementById("deleteGroup");
const pathProperties = document.getElementById("pathProperties");
const pathFillNone = document.getElementById("pathFillNone");
const pathStrokeColor = document.getElementById("pathStrokeColor");
const pathStrokeWidth = document.getElementById("pathStrokeWidth");
const pathStrokeValue = document.getElementById("pathStrokeValue");
const pathClosed = document.getElementById("pathClosed");
const editPathButton = document.getElementById("editPathButton");
const groupButton = document.getElementById("groupShapes");
const ungroupButton = document.getElementById("ungroupShapes");
const saveButton = document.getElementById("saveProject");
const undoButton = document.getElementById("undoButton");
const redoButton = document.getElementById("redoButton");

const emptyProperties = document.getElementById("emptyProperties");
const shapeProperties = document.getElementById("shapeProperties");

const shapeColor = document.getElementById("shapeColor");
const shapeWidth = document.getElementById("shapeWidth");
const shapeHeight = document.getElementById("shapeHeight");
const shapeRotation = document.getElementById("shapeRotation");

const widthValue = document.getElementById("widthValue");
const heightValue = document.getElementById("heightValue");
const rotationValue = document.getElementById("rotationValue");
const layerValue = document.getElementById("layerValue");

const duplicateButton = document.getElementById("duplicateShape");
const bringForwardButton = document.getElementById("bringForward");
const sendBackwardButton = document.getElementById("sendBackward");

const addImageButton = document.getElementById("addImageButton");
const imageInput = document.getElementById("imageInput");
const replaceImageButton = document.getElementById("replaceImageButton");
const imageEditHint = document.getElementById("imageEditHint");

const canvasBackground = document.getElementById("canvasBackground");
const transparentBackground = document.getElementById("transparentBackground");

const notification = document.getElementById("notification");

const exportPNGButton = document.getElementById("exportPNG");
const exportSVGButton = document.getElementById("exportSVG");
const artboardPreset = document.getElementById("artboardPreset");
const customArtboard = document.getElementById("customArtboard");
const artboardWidthInput = document.getElementById("artboardWidth");
const artboardHeightInput = document.getElementById("artboardHeight");
const applyArtboardSizeButton = document.getElementById("applyArtboardSize");
const showGridInput = document.getElementById("showGrid");


// ==========================================
// VARIÁVEIS
// ==========================================

let selectedShape = null;
const extraSelection = new Set(); // demais elementos da seleção múltipla
let dragState = null;
let vectorEdit = null;   // edição de nós em andamento: { shape, path, sel, drag }
let penState = null;     // ferramenta Bézier em andamento: { nodes, dragging }
let vectorOverlay = null;
let selectedText = false;
let draggingShape = null;
let resizingShape = null;
let resizeStart = null;
let imageReplacementTarget = null;

let offsetX = 0;
let offsetY = 0;

let history = [];
let historyIndex = -1;
let historyTimer = null;

// Biblioteca de projetos: cada projeto tem um ID único e imutável.
// currentProjectId = projeto da biblioteca que está aberto no editor (null = ainda não salvo).
const PROJECTS_KEY = "studioDesignProjects";
const CURRENT_PROJECT_KEY = "studioDesignCurrentProjectId";
const LEGACY_SLOT_KEY = "studioDesignProject"; // slot único antigo (só é lido/migrado)
let currentProjectId = null;

// JSON do estado do editor no último "ponto limpo" (salvo, aberto da biblioteca ou recém-criado).
// Comparar com o estado atual diz se há alterações não salvas. null = desconhecido (tratado como "não salvo").
let savedSnapshot = null;

// Resolve quando o armazenamento (IndexedDB ou plano B) terminou de iniciar.
let storageReadyPromise = Promise.resolve();


// ==========================================
// NOTIFICAÇÕES
// ==========================================

let notificationTimer = null;

function showNotification(message, duration) {
    notification.textContent = message;
    notification.classList.add("show");

    // Um único temporizador: uma mensagem nova não é apagada pelo temporizador da anterior.
    clearTimeout(notificationTimer);
    notificationTimer = setTimeout(function() {
        notification.classList.remove("show");
    }, duration || 2200);
}


// ==========================================
// DIÁLOGOS DO STUDIO (substituem confirm() e prompt() do navegador)
// ==========================================
// Funcionam também onde o navegador bloqueia diálogos nativos (iframes, previews).
// studioConfirm  -> Promise<boolean>        (true = confirmou, false = cancelou)
// studioPrompt   -> Promise<string | null>  (texto digitado, ou null se cancelou)

let studioDialogOpen = false;

function openStudioDialog(options) {
    const isPrompt = Boolean(options.input);

    return new Promise(function(resolve) {
        // Só um diálogo por vez: uma segunda chamada é tratada como cancelamento.
        if (studioDialogOpen) {
            resolve(isPrompt ? null : false);
            return;
        }
        studioDialogOpen = true;

        const previousFocus = document.activeElement;
        const uid = "studioDialog" + Date.now();

        const backdrop = document.createElement("div");
        backdrop.className = "studio-dialog-backdrop";

        const box = document.createElement("div");
        box.className = "studio-dialog";
        box.setAttribute("role", isPrompt ? "dialog" : "alertdialog");
        box.setAttribute("aria-modal", "true");
        box.setAttribute("aria-labelledby", uid + "Title");
        box.setAttribute("aria-describedby", uid + "Message");

        const title = document.createElement("h2");
        title.id = uid + "Title";
        title.textContent = options.title || "";

        const message = document.createElement("p");
        message.id = uid + "Message";
        message.textContent = options.message || "";

        box.append(title, message);

        let input = null;
        let errorLine = null;

        if (isPrompt) {
            const label = document.createElement("label");
            label.htmlFor = uid + "Input";
            label.textContent = options.input.label || "NOME";

            input = document.createElement("input");
            input.type = "text";
            input.id = uid + "Input";
            input.value = options.input.value || "";
            input.placeholder = options.input.placeholder || "";
            input.maxLength = options.input.maxLength || 80;
            input.autocomplete = "off";

            errorLine = document.createElement("div");
            errorLine.className = "studio-dialog-error";
            errorLine.setAttribute("role", "alert");

            box.append(label, input, errorLine);
        }

        const actions = document.createElement("div");
        actions.className = "studio-dialog-actions";

        const cancelButton = document.createElement("button");
        cancelButton.type = "button";
        cancelButton.className = "studio-dialog-cancel";
        cancelButton.textContent = options.cancelText || "Cancelar";

        const confirmButton = document.createElement("button");
        confirmButton.type = "button";
        confirmButton.className = "studio-dialog-confirm" + (options.danger ? " danger" : "");
        confirmButton.textContent = options.confirmText || "Confirmar";

        if (!options.hideCancel) actions.append(cancelButton);
        actions.append(confirmButton);
        box.appendChild(actions);
        backdrop.appendChild(box);

        function close(result) {
            backdrop.remove();
            studioDialogOpen = false;
            if (previousFocus && previousFocus.isConnected && typeof previousFocus.focus === "function") {
                try { previousFocus.focus(); } catch (error) { /* sem foco para devolver */ }
            }
            resolve(result);
        }

        function cancel() {
            close(isPrompt ? null : false);
        }

        function confirmDialog() {
            if (!isPrompt) {
                close(true);
                return;
            }
            const value = input.value.trim();
            if (!value && !options.input.allowEmpty) {
                errorLine.textContent = options.input.requiredMessage || "Digite um nome para continuar.";
                input.focus();
                return;
            }
            close(value);
        }

        cancelButton.addEventListener("click", cancel);
        confirmButton.addEventListener("click", confirmDialog);

        if (input) {
            input.addEventListener("input", function() {
                errorLine.textContent = "";
            });
        }

        // Clicar fora cancela somente confirmações (num campo de texto, evita perder o que foi digitado).
        backdrop.addEventListener("mousedown", function(event) {
            if (event.target === backdrop && !isPrompt) cancel();
        });

        backdrop.addEventListener("keydown", function(event) {
            // Teclas do diálogo não podem acionar atalhos do editor (Ctrl+Z, Ctrl+D...).
            event.stopPropagation();

            if (event.key === "Escape") {
                event.preventDefault();
                cancel();
                return;
            }

            if (event.key === "Enter" && event.target === input) {
                event.preventDefault();
                confirmDialog();
                return;
            }

            if (event.key === "Tab") {
                const focusable = Array.from(box.querySelectorAll("input, button"));
                const first = focusable[0];
                const last = focusable[focusable.length - 1];
                if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault();
                    last.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault();
                    first.focus();
                }
            }
        });

        document.body.appendChild(backdrop);

        if (input) {
            input.focus();
            input.select();
        } else if (options.danger) {
            cancelButton.focus(); // em ações destrutivas, Enter não confirma por acidente
        } else {
            confirmButton.focus();
        }
    });
}

function studioConfirm(options) {
    return openStudioDialog(options);
}

function studioPrompt(options) {
    return openStudioDialog(options);
}

// Aviso com um único botão (para erros que o usuário precisa ler com calma).
function studioAlert(options) {
    return openStudioDialog(Object.assign({ hideCancel: true, confirmText: "Entendi" }, options));
}


// ==========================================
// FUNDO DA PRANCHETA
// ==========================================

function applyBackground() {
    const isTransparent = transparentBackground.checked;

    canvas.classList.toggle("transparent", isTransparent);

    if (isTransparent) {
        canvas.style.backgroundColor = "#ffffff";
    } else {
        canvas.style.backgroundColor = canvasBackground.value;
    }
}

canvasBackground.addEventListener("input", function() {
    transparentBackground.checked = false;

    applyBackground();
    scheduleHistory();
});

transparentBackground.addEventListener("change", function() {
    applyBackground();
    recordHistory();

    if (transparentBackground.checked) {
        showNotification("Fundo transparente ativado!");
    } else {
        showNotification("Fundo colorido ativado!");
    }
});


// ==========================================
// CAMADAS
// ==========================================

function getOrderedShapes() {
    return Array.from(canvas.querySelectorAll(".shape")).sort(function(a, b) {
        return Number(a.dataset.layer || 2) - Number(b.dataset.layer || 2);
    });
}

function normalizeLayers() {
    const shapes = getOrderedShapes();

    shapes.forEach(function(shape, index) {
        const layer = index + 2;

        shape.dataset.layer = layer;
        shape.style.zIndex = layer;
    });

    updateLayerLabel();
    renderLayers();
}

function updateLayerLabel() {
    if (!selectedShape) return;

    const shapes = getOrderedShapes();
    const position = shapes.indexOf(selectedShape);

    if (position === -1) return;

    layerValue.textContent =
        "Camada " + (position + 1) + " de " + shapes.length;
}


let renderLayers = function renderLayersBase() {
    if (!layersList) return;
    const items = getOrderedShapes().slice().reverse();
    layersList.innerHTML = "";

    if (!items.length) {
        layersList.innerHTML = '<p class="layers-empty">Nenhum elemento adicional.</p>';
        return;
    }

    items.forEach(function(item, index) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "layer-item" + (isInSelection(item) ? " active" : "");
        const type = item.dataset.type;
        const icon = type === "path" ? "✒" : type === "text" ? "T" : type === "image" ? "▧" :
            type === "circle" ? "●" : type === "star" ? "★" :
            type === "line" ? "／" : type === "arrow" ? "➜" :
            type === "hexagon" ? "⬡" : "■";
        const label = type === "path" ? "Caminho" : type === "text" ? (item.dataset.text || item.textContent || "Texto") :
            type === "image" ? "Imagem" : type === "circle" ? "Círculo" :
            type === "star" ? "Estrela" : type === "rectangle" ? "Retângulo" :
            type === "line" ? "Linha" : type === "arrow" ? "Seta" :
            type === "hexagon" ? "Hexágono" : "Quadrado";
        const iconSpan = document.createElement("span");
        iconSpan.className = "layer-item-icon";
        iconSpan.textContent = icon;
        const nameSpan = document.createElement("span");
        nameSpan.className = "layer-item-name";
        nameSpan.textContent = label + " · " + (items.length - index);
        button.append(iconSpan, nameSpan);
        if (item.dataset.group) {
            const groupSpan = document.createElement("span");
            groupSpan.className = "layer-item-lock";
            groupSpan.textContent = "▣";
            groupSpan.title = "Em grupo";
            button.appendChild(groupSpan);
        }
        if (isLocked(item)) {
            const lockSpan = document.createElement("span");
            lockSpan.className = "layer-item-lock";
            lockSpan.textContent = "🔒";
            lockSpan.title = "Travado";
            button.appendChild(lockSpan);
        }
        button.draggable = true;
        button.addEventListener("dragstart", function(event) {
            draggedLayerShape = item;
            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData("text/plain", "camada");
        });
        button.addEventListener("dragover", function(event) {
            if (draggedLayerShape) event.preventDefault();
        });
        button.addEventListener("drop", function(event) {
            event.preventDefault();
            const moved = draggedLayerShape;
            draggedLayerShape = null;
            if (moved && moveShapeInOrder(moved, item)) {
                recordHistory();
                showNotification("Ordem das camadas alterada.");
            }
        });
        button.addEventListener("dragend", function() { draggedLayerShape = null; });
        button.addEventListener("click", function(event) {
            if (event.shiftKey) {
                toggleSelection(item);
            } else {
                selectWithGroup(item);
            }
            renderLayers();
        });
        layersList.appendChild(button);
    });
};

// ==========================================
// ESTADO DO PROJETO
// ==========================================

let globalColors = []; // cores globais do projeto (Etapa 14)

function getProjectState() {
    return {
        name: logoName.value,
        globalColors: globalColors.map(function(c) { return { id: c.id, name: c.name, color: c.color }; }),
        color: logoPreview.style.color || "#6633ff",
        size: logoPreview.style.fontSize || "48px",
        font: logoPreview.style.fontFamily || "Arial",
        textAlign: logoPreview.style.textAlign || "center",
        baseTextWeight: logoPreview.style.fontWeight || "400",
        baseTextItalic: logoPreview.style.fontStyle === "italic",
        baseTextSpacing: parseFloat(logoPreview.style.letterSpacing) || 0,
        // Título (h2): o que está escrito, se está oculto (modelos) e onde fica. Sem isso, desfazer/abrir
        // reexibia o título e perdia a posição do modelo.
        logoText: logoPreview.textContent,
        logoHidden: logoPreview.style.display === "none",
        logoLayout: {
            position: logoPreview.style.position || "",
            top: logoPreview.style.top || "",
            left: logoPreview.style.left || "",
            right: logoPreview.style.right || "",
            margin: logoPreview.style.margin || ""
        },

        backgroundColor: canvasBackground.value,
        transparentBackground: transparentBackground.checked,
        artboardWidth: parseInt(canvas.dataset.artboardWidth || canvas.style.width || canvas.clientWidth),
        artboardHeight: parseInt(canvas.dataset.artboardHeight || canvas.style.height || canvas.clientHeight),

        shapes: getOrderedShapes().map(function(shape) {
            return {
                type: shape.dataset.type,
                color: shape.dataset.color || "#6633ff",
                width: shape.style.width,
                height: shape.style.height,
                left: shape.style.left,
                top: shape.style.top,
                rotation: shape.dataset.rotation || "0",
                layer: Number(shape.dataset.layer || 2),
                opacity: shape.dataset.opacity || "1",
                fit: shape.dataset.fit || "",
                src: shape.dataset.src || "",
                strokeWidth: shape.dataset.strokeWidth || "",
                strokeColor: shape.dataset.strokeColor || "",
                locked: shape.dataset.locked === "true",
                group: shape.dataset.group || "",
                path: shape.dataset.type === "path" ? (shape.dataset.path || "") : "",
                fillNone: shape.dataset.fillNone === "true",
                text: shape.dataset.text || "",
                fontFamily: shape.dataset.fontFamily || "Arial",
                fontSize: shape.dataset.fontSize || "32",
                fontWeight: shape.dataset.fontWeight || "400",
                italic: shape.dataset.italic === "true",
                letterSpacing: shape.dataset.letterSpacing || "0",
                textAlign: shape.dataset.textAlign || "center",
                lineHeight: shape.dataset.lineHeight || "",
                wordSpacing: shape.dataset.wordSpacing || "",
                paragraphSpacing: shape.dataset.paragraphSpacing || "",
                kerning: shape.dataset.kerning || "",
                textStroke: shape.dataset.textStroke || "",
                textStrokeColor: shape.dataset.textStrokeColor || "",
                underline: shape.dataset.underline || "",
                strike: shape.dataset.strike || "",
                textTransform: shape.dataset.textTransform || "",
                textMode: shape.dataset.textMode || "",
                textGeom: shape.dataset.textGeom || "",
                textPathFlip: shape.dataset.textPathFlip || "",
                textPathOffset: shape.dataset.textPathOffset || "",
                blend: shape.dataset.blend || "",
                gradient: shape.dataset.gradient || "",
                shadow: shape.dataset.shadow || "",
                name: shape.dataset.name || "",
                hidden: shape.dataset.hidden === "true",
                flipX: shape.dataset.flipX === "true",
                flipY: shape.dataset.flipY === "true",
                strokeCap: shape.dataset.strokeCap || "",
                strokeJoin: shape.dataset.strokeJoin || "",
                strokeDash: shape.dataset.strokeDash || "",
                strokeMiter: shape.dataset.strokeMiter || "",
                outlineWidth: shape.dataset.outlineWidth || "",
                outlineColor: shape.dataset.outlineColor || "",
                outlineCap: shape.dataset.outlineCap || "",
                outlineJoin: shape.dataset.outlineJoin || "",
                outlineDash: shape.dataset.outlineDash || "",
                outlineMiter: shape.dataset.outlineMiter || "",
                colorRef: shape.dataset.colorRef || "",
                strokeRef: shape.dataset.strokeRef || "",
                crop: shape.dataset.crop || "",
                imgAdjust: shape.dataset.imgAdjust || "",
                mask: shape.dataset.mask || "",
                maskSource: shape.dataset.maskSource || "",
                fade: shape.dataset.fade || ""
            };
        })
    };
}


// ==========================================
// IMAGENS DO PROJETO — REGISTRO EM MEMÓRIA
// ==========================================
// As imagens (data URLs, grandes) ficam UMA vez só em "imageRegistry". O histórico, o "ponto limpo"
// (alterações não salvas) e os projetos guardados usam apenas uma referência curta ("img:<chave>").
// A chave é calculada a partir do conteúdo: a mesma imagem usada 10 vezes (ou em 50 estados do
// histórico) ocupa o espaço de uma só.

const imageRegistry = new Map(); // chave -> data URL
const imageSourceKeys = new Map(); // data URL -> chave (evita recalcular o hash a cada leitura)
const IMAGE_REF_PREFIX = "img:";

function hashImageSource(text) {
    // cyrb53: hash de 53 bits, rápido e sem dependências.
    let h1 = 0xdeadbeef;
    let h2 = 0x41c6ce57;
    for (let index = 0; index < text.length; index++) {
        const code = text.charCodeAt(index);
        h1 = Math.imul(h1 ^ code, 2654435761);
        h2 = Math.imul(h2 ^ code, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

// Registra a imagem (se ainda não estiver) e devolve a chave. Conteúdos diferentes nunca dividem a mesma chave.
function registerImageSource(source) {
    const known = imageSourceKeys.get(source);
    if (known) return known;

    const base = "img_" + hashImageSource(source).toString(36) + "_" + source.length.toString(36);
    let key = base;
    let attempt = 0;

    while (imageRegistry.has(key) && imageRegistry.get(key) !== source) {
        attempt++;
        key = base + "_" + attempt;
    }

    imageRegistry.set(key, source);
    imageSourceKeys.set(source, key);
    return key;
}

// Troca as imagens embutidas (data:) de um estado por referências. Devolve o próprio objeto.
function tokenizeState(state) {
    (state.shapes || []).forEach(function(shape) {
        if (typeof shape.src === "string" && shape.src.indexOf("data:") === 0) {
            shape.src = IMAGE_REF_PREFIX + registerImageSource(shape.src);
        }
    });
    return state;
}

function collectImageKeys(state) {
    const keys = [];
    (state.shapes || []).forEach(function(shape) {
        if (typeof shape.src === "string" && shape.src.indexOf(IMAGE_REF_PREFIX) === 0) {
            const key = shape.src.slice(IMAGE_REF_PREFIX.length);
            if (keys.indexOf(key) === -1) keys.push(key);
        }
    });
    return keys;
}

// Faz o caminho inverso (referência -> imagem). Se a imagem não estiver disponível, falha em vez de
// abrir um projeto com imagem "em branco".
function expandState(state) {
    (state.shapes || []).forEach(function(shape) {
        if (typeof shape.src === "string" && shape.src.indexOf(IMAGE_REF_PREFIX) === 0) {
            const key = shape.src.slice(IMAGE_REF_PREFIX.length);
            const source = imageRegistry.get(key);
            if (source === undefined) throw new Error("Uma imagem do projeto não foi encontrada (" + key + ").");
            shape.src = source;
        }
    });
    return state;
}

// Estado atual do editor, já com referências no lugar das imagens (formato do histórico e do armazenamento).
function serializeState() {
    return JSON.stringify(tokenizeState(getProjectState()));
}


// ==========================================
// HISTÓRICO
// ==========================================

let historyPending = false;

function recordHistory() {
    historyPending = false;
    const state = serializeState();

    if (history[historyIndex] === state) return;

    history = history.slice(0, historyIndex + 1);
    history.push(state);

    if (history.length > 50) {
        history.shift();
    }

    historyIndex = history.length - 1;

    updateHistoryButtons();
}

function scheduleHistory() {
    clearTimeout(historyTimer);
    historyPending = true;

    historyTimer = setTimeout(function() {
        recordHistory();
    }, 250);
}

function updateHistoryButtons() {
    undoButton.disabled = historyIndex <= 0;
    redoButton.disabled = historyIndex >= history.length - 1;
}


// ==========================================
// CRIAR ELEMENTOS
// ==========================================

// Estrela e seta são caracteres: o tamanho do caractere acompanha o elemento (igual ao SVG/PNG exportado,
// que usa a largura da estrela e a altura da seta como tamanho da fonte).
function syncGlyphSize(shape) {
    if (shape.dataset.type === "star") shape.style.fontSize = (parseFloat(shape.style.width) || 0) + "px";
    if (shape.dataset.type === "arrow") shape.style.fontSize = (parseFloat(shape.style.height) || 0) + "px";
}

function createShape(item) {
    const shape = document.createElement("div");

    shape.classList.add("shape");

    shape.dataset.type = item.type;
    shape.dataset.color = item.color || "#6633ff";
    shape.dataset.rotation = item.rotation || "0";
    shape.dataset.layer = item.layer || 2;

    if (item.group) shape.dataset.group = String(item.group);

    if (item.locked === true || item.locked === "true") {
        shape.dataset.locked = "true";
        shape.classList.add("locked");
    }

    shape.style.width = item.width;
    shape.style.height = item.height;
    shape.style.left = item.left;
    shape.style.top = item.top;

    shape.style.setProperty(
        "--rotation",
        (item.rotation || "0") + "deg"
    );

    shape.style.zIndex = item.layer || 2;

    // Opacidade do elemento (usada, por exemplo, pelo escurecimento das fotos dos modelos).
    // Guardada em data-opacity para ser salva no projeto e exportada no SVG/PNG.
    const opacity = Number(item.opacity);
    if (item.opacity !== undefined && item.opacity !== "" && opacity >= 0 && opacity < 1) {
        shape.dataset.opacity = String(opacity);
        shape.style.opacity = String(opacity);
    }

    if (item.gradient) shape.dataset.gradient = typeof item.gradient === "string" ? item.gradient : JSON.stringify(item.gradient);
    if (item.shadow) shape.dataset.shadow = typeof item.shadow === "string" ? item.shadow : JSON.stringify(item.shadow);
    if (item.name) shape.dataset.name = String(item.name).slice(0, 60);
    ["strokeCap", "strokeJoin", "strokeDash", "strokeMiter", "outlineWidth", "outlineColor", "outlineCap", "outlineJoin", "outlineDash", "outlineMiter", "colorRef", "strokeRef"].forEach(function(key) {
        if (item[key] !== undefined && item[key] !== null && item[key] !== "") shape.dataset[key] = String(item[key]).slice(0, 40);
    });
    ["crop", "imgAdjust", "fade"].forEach(function(key) {
        if (item[key]) shape.dataset[key] = typeof item[key] === "string" ? item[key].slice(0, 400) : JSON.stringify(item[key]);
    });
    if (item.blend) shape.dataset.blend = String(item.blend).slice(0, 20);
    ["mask", "maskSource"].forEach(function(key) {
        if (item[key]) shape.dataset[key] = typeof item[key] === "string" ? item[key].slice(0, 60000) : JSON.stringify(item[key]);
    });
    if (item.flipX) shape.dataset.flipX = "true";
    if (item.flipY) shape.dataset.flipY = "true";
    if (item.flipX || item.flipY) applyFlipVars(shape);
    if (item.hidden) { shape.dataset.hidden = "true"; shape.style.display = "none"; }

    if (item.type === "circle") {
        shape.classList.add("shape-circle");
        shape.style.backgroundColor = item.color;
    }

    if (item.type === "square") {
        shape.classList.add("shape-square");
        shape.style.backgroundColor = item.color;
    }

    if (item.type === "rectangle") {
        shape.classList.add("shape-rectangle");
        shape.style.backgroundColor = item.color;
    }

    // Anel / contorno (sem preenchimento): guardado no projeto e exportado como traço.
    if (["circle", "square", "rectangle"].indexOf(item.type) !== -1 && Number(item.strokeWidth) > 0) {
        shape.dataset.strokeWidth = String(Number(item.strokeWidth));
        shape.dataset.strokeColor = item.strokeColor || item.color || "#6633ff";
        shape.style.backgroundColor = "transparent";
        shape.style.border = shape.dataset.strokeWidth + "px solid " + shape.dataset.strokeColor;
        shape.style.boxSizing = "border-box";
    }

    if (item.type === "line") {
        shape.classList.add("shape-line");
        shape.style.backgroundColor = item.color;
    }

    if (item.type === "arrow") {
        shape.classList.add("shape-arrow");
        shape.textContent = "➜";
        shape.style.color = item.color;
        syncGlyphSize(shape);
    }

    if (item.type === "path") {
        shape.classList.add("shape-path");
        shape.dataset.path = typeof item.path === "string" ? item.path : JSON.stringify(item.path || { closed: false, nodes: [] });
        if (item.fillNone === true || item.fillNone === "true") shape.dataset.fillNone = "true";
        if (Number(item.strokeWidth) > 0) {
            shape.dataset.strokeWidth = String(Number(item.strokeWidth));
            shape.dataset.strokeColor = item.strokeColor || "#000000";
        }
        renderPathShape(shape);
    }

    if (item.type === "hexagon") {
        shape.classList.add("shape-hexagon");
        shape.style.backgroundColor = item.color;
    }

    if (item.type === "star") {
        shape.classList.add("shape-star");
        shape.textContent = "★";
        shape.style.fontSize = item.width;
        shape.style.color = item.color;
    }

    if (item.type === "text") {
        shape.classList.add("shape-text");
        shape.dataset.text = item.text || "Novo texto";
        shape.dataset.fontFamily = item.fontFamily || "Arial";
        shape.dataset.fontSize = item.fontSize || "32";
        shape.dataset.fontWeight = item.fontWeight || "400";
        shape.dataset.italic = String(Boolean(item.italic));
        shape.dataset.letterSpacing = item.letterSpacing || "0";
        shape.dataset.textAlign = item.textAlign || "center";
        shape.textContent = shape.dataset.text;
        shape.style.color = item.color || "#6633ff";
        shape.style.fontFamily = shape.dataset.fontFamily;
        shape.style.fontSize = shape.dataset.fontSize + "px";
        shape.style.fontWeight = shape.dataset.fontWeight;
        shape.style.fontStyle = item.italic ? "italic" : "normal";
        shape.style.letterSpacing = shape.dataset.letterSpacing + "px";
        shape.style.textAlign = shape.dataset.textAlign;
        shape.style.width = item.width || "auto";
        shape.style.height = item.height || "auto";
        if (Number(item.lineHeight) > 0) {
            shape.dataset.lineHeight = String(Number(item.lineHeight));
            shape.style.lineHeight = shape.dataset.lineHeight;
        }
        ["wordSpacing", "paragraphSpacing", "kerning", "textStroke", "textStrokeColor", "underline", "strike", "textTransform"].forEach(function(key) {
            if (item[key]) shape.dataset[key] = String(item[key]).slice(0, 40);
        });
        ["textMode", "textPathFlip", "textPathOffset"].forEach(function(key) { if (item[key]) shape.dataset[key] = String(item[key]).slice(0, 20); });
        if (item.textGeom) shape.dataset.textGeom = typeof item.textGeom === "string" ? item.textGeom.slice(0, 60000) : JSON.stringify(item.textGeom);
        applyTextExtras(shape);
    }

    if (item.type === "image") {
        shape.classList.add("shape-image");
        shape.dataset.src = item.src;

        const image = document.createElement("img");

        image.src = item.src;
        image.alt = "Imagem adicionada ao projeto";
        image.draggable = false;

        // "cover" = foto preenche a caixa cortando as sobras (usado nos modelos).
        // Sem isso, vale o padrão do CSS ("contain": a foto inteira aparece).
        if (item.fit === "cover") {
            shape.dataset.fit = "cover";
            image.style.objectFit = "cover";
        }

        shape.appendChild(image);
    }

    canvas.appendChild(shape);
    applyEffects(shape);

    return shape;
}


// ==========================================
// RESTAURAR PROJETO
// ==========================================

// Texto, visibilidade e posição do título. Projetos antigos (sem esses campos) seguem o comportamento anterior.
function applyLogoState(state) {
    const hidden = Boolean(state.logoHidden);
    const text = typeof state.logoText === "string" ? state.logoText : (state.name || "Sua marca");
    const layout = state.logoLayout || {};

    logoPreview.textContent = hidden ? "" : text;
    logoPreview.style.display = hidden ? "none" : "";

    ["position", "top", "left", "right", "margin"].forEach(function(property) {
        logoPreview.style[property] = layout[property] || "";
    });
}

function restoreState(stateString) {
    const state = JSON.parse(stateString);
    expandState(state); // falha antes de mexer no editor se faltar alguma imagem

    logoName.value = state.name || "";
    applyLogoState(state);

    logoPreview.style.color = state.color || "#6633ff";
    logoPreview.style.fontSize = state.size || "48px";
    logoPreview.style.fontFamily = state.font || "Arial";
    logoPreview.style.textAlign = state.textAlign || "center";
    logoPreview.style.fontWeight = state.baseTextWeight || "400";
    logoPreview.style.fontStyle = state.baseTextItalic ? "italic" : "normal";
    logoPreview.style.letterSpacing = (state.baseTextSpacing || 0) + "px";

    logoSize.value = parseInt(logoPreview.style.fontSize) || 48;
    logoFont.value = state.font || "Arial";

    canvasBackground.value = state.backgroundColor || "#ffffff";
    transparentBackground.checked = Boolean(state.transparentBackground);

    if (state.artboardWidth && state.artboardHeight) {
        setArtboardSize(state.artboardWidth, state.artboardHeight, false);
        artboardWidthInput.value = state.artboardWidth;
        artboardHeightInput.value = state.artboardHeight;
        artboardPreset.value = "custom";
        customArtboard.hidden = false;
    }

    applyBackground();

    canvas.querySelectorAll(".shape").forEach(function(shape) {
        shape.remove();
    });

    selectedShape = null;
    globalColors = sanitizeGlobalColors(state.globalColors);

    (state.shapes || []).forEach(function(item) {
        createShape(item);
    });

    normalizeLayers();
    selectShape(null);
    renderLayers();
}


// ==========================================
// DESFAZER E REFAZER
// ==========================================

// Uma edição feita há menos de 250 ms ainda não entrou no histórico: grava agora, para que
// desfazer/refazer a trate como um passo (antes ela era descartada).
function flushHistory() {
    if (vectorEdit) exitVectorEdit(); // conclui a edição de nós: ela passa a ser um passo desfazível
    if (!historyPending) return;
    clearTimeout(historyTimer);
    recordHistory();
}

function undo() {
    flushHistory();
    if (historyIndex <= 0) return;

    clearTimeout(historyTimer);

    historyIndex--;

    restoreState(history[historyIndex]);

    updateHistoryButtons();
}

function redo() {
    flushHistory();
    if (historyIndex >= history.length - 1) return;

    clearTimeout(historyTimer);

    historyIndex++;

    restoreState(history[historyIndex]);

    updateHistoryButtons();
}

undoButton.addEventListener("click", undo);
redoButton.addEventListener("click", redo);


// ==========================================
// SELEÇÃO MÚLTIPLA, TRAVAR, ALINHAR (Etapa 4)
// ==========================================
// Seleção: "selectedShape" continua sendo o elemento principal; "extraSelection" guarda os demais
// (Shift+clique, Ctrl+A). Todas as ações em grupo terminam gravando UM passo no histórico.

function getSelectedShapes() {
    return selectedShape ? [selectedShape].concat(Array.from(extraSelection)) : [];
}

function isLocked(shape) {
    return shape.dataset.locked === "true";
}

function isInSelection(shape) {
    return shape === selectedShape || extraSelection.has(shape);
}

// Shift+clique: adiciona/remove da seleção.
function toggleSelection(shape) {
    // Membro de um grupo: Shift+clique adiciona/remove o grupo inteiro.
    const members = groupMembers(shape);
    if (members.length > 1) {
        const current = getSelectedShapes();
        const next = members.every(isInSelection)
            ? current.filter(function(item) { return members.indexOf(item) === -1; })
            : current.concat(members.filter(function(item) { return !isInSelection(item); }));
        setSelection(next);
        return;
    }

    if (!selectedShape) {
        selectShape(shape);
        return;
    }

    if (shape === selectedShape) {
        if (extraSelection.size === 0) {
            selectShape(null);
            return;
        }
        const next = extraSelection.values().next().value;
        extraSelection.delete(next);
        selectedShape.classList.remove("selected");
        selectedShape = next;
    } else if (extraSelection.has(shape)) {
        extraSelection.delete(shape);
        shape.classList.remove("selected");
    } else {
        extraSelection.add(shape);
        shape.classList.add("selected");
    }

    refreshSelectionUI();
}

function selectAllShapes() {
    const shapes = getOrderedShapes().filter(function(shape) { return shape.dataset.hidden !== "true"; });
    if (!shapes.length) return;
    selectShape(shapes[shapes.length - 1]);
    shapes.slice(0, -1).forEach(function(shape) {
        extraSelection.add(shape);
        shape.classList.add("selected");
    });
    refreshSelectionUI();
}

// Atualiza painéis conforme haja 1 ou vários elementos selecionados.
function refreshSelectionUI() {
    if (extraSelection.size === 0) {
        selectShape(selectedShape);
        return;
    }

    selectedText = false;
    logoPreview.style.outline = "none";
    emptyProperties.hidden = true;
    shapeProperties.hidden = true;
    textProperties.hidden = true;
    commonProperties.hidden = true;
    multiProperties.hidden = false;

    const group = getSelectedShapes();
    multiTitle.textContent = group.length + " elementos selecionados";
    const groupIds = group.map(function(shape) { return shape.dataset.group || ""; });
    const alreadyOneGroup = groupIds[0] !== "" && groupIds.every(function(id) { return id === groupIds[0]; })
        && getOrderedShapes().filter(function(shape) { return shape.dataset.group === groupIds[0]; }).length === group.length;
    groupButton.hidden = alreadyOneGroup;
    ungroupButton.hidden = !groupIds.some(function(id) { return id !== ""; });
    const allLocked = group.every(isLocked);
    lockGroupButton.textContent = allLocked ? "🔓 Destravar seleção" : "🔒 Travar seleção";

    renderLayers();
    updateSelectionBox();
}

function updateCommonPanel() {
    if (!selectedShape || extraSelection.size) {
        commonProperties.hidden = true;
        return;
    }

    commonProperties.hidden = false;

    const width = selectedShape.offsetWidth;
    const height = selectedShape.offsetHeight;
    const centerX = parseFloat(selectedShape.style.left) || 0;
    const centerY = parseFloat(selectedShape.style.top) || 0;
    const parsedOpacity = parseFloat(selectedShape.dataset.opacity);
    const opacity = Math.round((isNaN(parsedOpacity) ? 1 : parsedOpacity) * 100);
    const locked = isLocked(selectedShape);

    shapeX.value = Math.round(centerX - width / 2);
    shapeY.value = Math.round(centerY - height / 2);
    shapeOpacity.value = opacity;
    opacityValue.textContent = opacity + " %";
    lockShapeButton.textContent = locked ? "🔓 Destravar elemento" : "🔒 Travar elemento";

    // Travado: posição, tamanho e rotação ficam protegidos (a cor e o conteúdo continuam editáveis).
    [shapeX, shapeY, shapeWidth, shapeHeight, shapeRotation].forEach(function(input) {
        input.disabled = locked;
    });
    syncEffectsPanel();
}

function setShapeOpacity(shape, percent) {
    const value = Math.max(0, Math.min(100, Number(percent))) / 100;
    if (value >= 1) {
        delete shape.dataset.opacity;
        shape.style.opacity = "";
    } else {
        shape.dataset.opacity = String(value);
        shape.style.opacity = String(value);
    }
}

function setLocked(shapes, locked) {
    shapes.forEach(function(shape) {
        if (locked) {
            shape.dataset.locked = "true";
            shape.classList.add("locked");
        } else {
            delete shape.dataset.locked;
            shape.classList.remove("locked");
        }
    });
}

function toggleLockOfSelection() {
    const group = getSelectedShapes();
    if (!group.length) return;
    setLocked(group, !group.every(isLocked));
    if (extraSelection.size) refreshSelectionUI();
    else updateCommonPanel();
    renderLayers();
    recordHistory();
    showNotification(group.every(isLocked) ? "Travado." : "Destravado.");
}

// Limites do alinhamento: a seleção (vários elementos) ou a prancheta (um elemento).
function getSelectionBounds(group) {
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;

    group.forEach(function(shape) {
        const halfWidth = shape.offsetWidth / 2;
        const halfHeight = shape.offsetHeight / 2;
        const centerX = parseFloat(shape.style.left) || 0;
        const centerY = parseFloat(shape.style.top) || 0;
        left = Math.min(left, centerX - halfWidth);
        right = Math.max(right, centerX + halfWidth);
        top = Math.min(top, centerY - halfHeight);
        bottom = Math.max(bottom, centerY + halfHeight);
    });

    return { left: left, top: top, right: right, bottom: bottom };
}

function alignSelection(mode) {
    const group = getSelectedShapes();
    if (!group.length) return;

    const movable = group.filter(function(shape) { return !isLocked(shape); });
    if (!movable.length) {
        showNotification("Elementos travados não podem ser movidos.");
        return;
    }

    const bounds = extraSelection.size
        ? getSelectionBounds(group)
        : { left: 0, top: 0, right: canvas.clientWidth, bottom: canvas.clientHeight };

    movable.forEach(function(shape) {
        const halfWidth = shape.offsetWidth / 2;
        const halfHeight = shape.offsetHeight / 2;

        if (mode === "left") shape.style.left = (bounds.left + halfWidth) + "px";
        if (mode === "center") shape.style.left = ((bounds.left + bounds.right) / 2) + "px";
        if (mode === "right") shape.style.left = (bounds.right - halfWidth) + "px";
        if (mode === "top") shape.style.top = (bounds.top + halfHeight) + "px";
        if (mode === "middle") shape.style.top = ((bounds.top + bounds.bottom) / 2) + "px";
        if (mode === "bottom") shape.style.top = (bounds.bottom - halfHeight) + "px";
    });

    updateSelectionBox();
    updateCommonPanel();
    recordHistory();
}

// Distribui o espaço entre os elementos (o primeiro e o último ficam onde estão).
function distributeSelection(axis) {
    const group = getSelectedShapes();
    if (group.length < 3) {
        showNotification("Selecione pelo menos 3 elementos para distribuir.");
        return;
    }

    const horizontal = axis === "h";
    const center = function(shape) { return parseFloat(shape.style[horizontal ? "left" : "top"]) || 0; };
    const size = function(shape) { return horizontal ? shape.offsetWidth : shape.offsetHeight; };
    const sorted = group.slice().sort(function(a, b) { return center(a) - center(b); });
    const middle = sorted.slice(1, -1);

    if (middle.some(isLocked)) {
        showNotification("Há elementos travados no meio da seleção; destrave-os para distribuir.");
        return;
    }

    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    const start = center(first) - size(first) / 2;
    const end = center(last) + size(last) / 2;
    const totalSizes = sorted.reduce(function(sum, shape) { return sum + size(shape); }, 0);
    const gap = (end - start - totalSizes) / (sorted.length - 1);

    let cursor = start + size(first) + gap;
    middle.forEach(function(shape) {
        shape.style[horizontal ? "left" : "top"] = (cursor + size(shape) / 2) + "px";
        cursor += size(shape) + gap;
    });

    updateSelectionBox();
    recordHistory();
}

// Move a seleção com as setas (Shift = 10 px). Elementos travados não se movem.
function nudgeSelection(dx, dy) {
    const movable = getSelectedShapes().filter(function(shape) { return !isLocked(shape); });
    if (!movable.length) return;

    movable.forEach(function(shape) {
        shape.style.left = Math.max(0, Math.min(canvas.clientWidth, (parseFloat(shape.style.left) || 0) + dx)) + "px";
        shape.style.top = Math.max(0, Math.min(canvas.clientHeight, (parseFloat(shape.style.top) || 0) + dy)) + "px";
    });

    updateSelectionBox();
    updateCommonPanel();
    scheduleHistory();
}

function shapeToItem(shape, offset) {
    return {
        type: shape.dataset.type,
        color: shape.dataset.color,
        width: shape.style.width,
        height: shape.style.height,
        left: (parseFloat(shape.style.left) + offset) + "px",
        top: (parseFloat(shape.style.top) + offset) + "px",
        rotation: shape.dataset.rotation || "0",
        opacity: shape.dataset.opacity || "1",
        fit: shape.dataset.fit || "",
        layer: getOrderedShapes().length + 2,
        src: shape.dataset.src || "",
        strokeWidth: shape.dataset.strokeWidth || "",
        strokeColor: shape.dataset.strokeColor || "",
        path: shape.dataset.path || "",
        fillNone: shape.dataset.fillNone === "true",
        text: shape.dataset.text || "",
        fontFamily: shape.dataset.fontFamily || "Arial",
        fontSize: shape.dataset.fontSize || "32",
        fontWeight: shape.dataset.fontWeight || "400",
        italic: shape.dataset.italic === "true",
        letterSpacing: shape.dataset.letterSpacing || "0",
        textAlign: shape.dataset.textAlign || "center",
        lineHeight: shape.dataset.lineHeight || "",
        wordSpacing: shape.dataset.wordSpacing || "",
        paragraphSpacing: shape.dataset.paragraphSpacing || "",
        kerning: shape.dataset.kerning || "",
        textStroke: shape.dataset.textStroke || "",
        textStrokeColor: shape.dataset.textStrokeColor || "",
        underline: shape.dataset.underline || "",
        strike: shape.dataset.strike || "",
        textTransform: shape.dataset.textTransform || "",
        textMode: shape.dataset.textMode || "",
        textGeom: shape.dataset.textGeom || "",
        textPathFlip: shape.dataset.textPathFlip || "",
        textPathOffset: shape.dataset.textPathOffset || "",
        blend: shape.dataset.blend || "",
        gradient: shape.dataset.gradient || "",
        shadow: shape.dataset.shadow || "",
        name: shape.dataset.name || "",
        flipX: shape.dataset.flipX === "true",
        flipY: shape.dataset.flipY === "true",
        strokeCap: shape.dataset.strokeCap || "",
        strokeJoin: shape.dataset.strokeJoin || "",
        strokeDash: shape.dataset.strokeDash || "",
        strokeMiter: shape.dataset.strokeMiter || "",
        outlineWidth: shape.dataset.outlineWidth || "",
        outlineColor: shape.dataset.outlineColor || "",
        outlineCap: shape.dataset.outlineCap || "",
        outlineJoin: shape.dataset.outlineJoin || "",
        outlineDash: shape.dataset.outlineDash || "",
        outlineMiter: shape.dataset.outlineMiter || "",
        colorRef: shape.dataset.colorRef || "",
        strokeRef: shape.dataset.strokeRef || "",
        crop: shape.dataset.crop || "",
        imgAdjust: shape.dataset.imgAdjust || "",
        mask: shape.dataset.mask || "",
        maskSource: shape.dataset.maskSource || "",
        fade: shape.dataset.fade || ""
    };
}

function duplicateGroup() {
    const ordered = getOrderedShapes().filter(isInSelection);
    if (!ordered.length) return;

    // Cópias de elementos agrupados formam um grupo novo (não se misturam ao original).
    const groupMap = {};
    const copies = ordered.map(function(shape) {
        const copy = createShape(shapeToItem(shape, 22));
        const oldGroup = shape.dataset.group;
        if (oldGroup) {
            if (!groupMap[oldGroup]) groupMap[oldGroup] = newGroupId();
            copy.dataset.group = groupMap[oldGroup];
        }
        return copy;
    });

    normalizeLayers();
    selectShape(copies[copies.length - 1]);
    copies.slice(0, -1).forEach(function(shape) {
        extraSelection.add(shape);
        shape.classList.add("selected");
    });
    refreshSelectionUI();
    recordHistory();
    showNotification(copies.length + " elementos duplicados!");
}

function deleteSelection() {
    const group = getSelectedShapes();
    if (!group.length) {
        showNotification("Selecione um elemento primeiro.");
        return;
    }

    const removable = group.filter(function(shape) { return !isLocked(shape); });
    if (!removable.length) {
        showNotification("Elemento travado. Destrave para remover.");
        return;
    }

    removable.forEach(function(shape) { shape.remove(); });

    normalizeLayers();
    selectShape(null);
    recordHistory();

    if (removable.length > 1) showNotification(removable.length + " elementos removidos.");
    else showNotification("Elemento removido.");
}

shapeX.addEventListener("input", applyPositionInputs);
shapeY.addEventListener("input", applyPositionInputs);

function applyPositionInputs() {
    if (!selectedShape || extraSelection.size || isLocked(selectedShape)) return;
    if (shapeX.value === "" || shapeY.value === "") return;

    selectedShape.style.left = (Number(shapeX.value) + selectedShape.offsetWidth / 2) + "px";
    selectedShape.style.top = (Number(shapeY.value) + selectedShape.offsetHeight / 2) + "px";
    updateSelectionBox();
    scheduleHistory();
}

shapeOpacity.addEventListener("input", function() {
    if (!selectedShape || extraSelection.size) return;
    setShapeOpacity(selectedShape, shapeOpacity.value);
    opacityValue.textContent = shapeOpacity.value + " %";
    scheduleHistory();
});

lockShapeButton.addEventListener("click", toggleLockOfSelection);
lockGroupButton.addEventListener("click", toggleLockOfSelection);
duplicateGroupButton.addEventListener("click", duplicateGroup);
deleteGroupButton.addEventListener("click", deleteSelection);

document.querySelectorAll("[data-align]").forEach(function(button) {
    button.addEventListener("click", function() { alignSelection(button.dataset.align); });
});
document.querySelectorAll("[data-distribute]").forEach(function(button) {
    button.addEventListener("click", function() { distributeSelection(button.dataset.distribute); });
});


// ----- Grupos (lógicos): membros com o mesmo data-group selecionam, movem, alinham, duplicam e travam juntos -----

function newGroupId() {
    return "g" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function groupMembers(shape) {
    if (!shape.dataset.group) return [shape];
    return getOrderedShapes().filter(function(item) { return item.dataset.group === shape.dataset.group; });
}

// Define a seleção inteira de uma vez (o último da lista vira o principal).
function setSelection(shapes) {
    if (!shapes.length) {
        selectShape(null);
        return;
    }
    selectShape(shapes[shapes.length - 1]);
    shapes.slice(0, -1).forEach(function(shape) {
        extraSelection.add(shape);
        shape.classList.add("selected");
    });
    refreshSelectionUI();
}

function selectWithGroup(shape) {
    const members = groupMembers(shape);
    if (members.length > 1) setSelection(members.filter(function(item) { return item !== shape; }).concat([shape]));
    else selectShape(shape);
}

function groupSelection() {
    const group = getSelectedShapes();
    if (group.length < 2) {
        showNotification("Selecione pelo menos 2 elementos para agrupar.");
        return;
    }
    const id = newGroupId();
    group.forEach(function(shape) { shape.dataset.group = id; });
    refreshSelectionUI();
    recordHistory();
    showNotification("Elementos agrupados.");
}

function ungroupSelection() {
    const group = getSelectedShapes().filter(function(shape) { return shape.dataset.group; });
    if (!group.length) return;
    // Desagrupa os grupos inteiros que tocam a seleção.
    const ids = new Set(group.map(function(shape) { return shape.dataset.group; }));
    getOrderedShapes().forEach(function(shape) {
        if (ids.has(shape.dataset.group)) delete shape.dataset.group;
    });
    refreshSelectionUI();
    recordHistory();
    showNotification("Grupo desfeito.");
}

groupButton.addEventListener("click", groupSelection);
ungroupButton.addEventListener("click", ungroupSelection);

// ----- Guias inteligentes (encaixe) -----

function computeSnapTargets() {
    const xs = [0, canvas.clientWidth / 2, canvas.clientWidth];
    const ys = [0, canvas.clientHeight / 2, canvas.clientHeight];

    getOrderedShapes().filter(function(shape) { return !isInSelection(shape) && shape.dataset.hidden !== "true"; }).forEach(function(shape) {
        const box = getSelectionBounds([shape]);
        xs.push(box.left, (box.left + box.right) / 2, box.right);
        ys.push(box.top, (box.top + box.bottom) / 2, box.bottom);
    });

    return { xs: xs, ys: ys };
}

function snapDelta(bounds, dx, dy, targets, threshold) {
    function best(values, candidates) {
        let result = null;
        values.forEach(function(value) {
            candidates.forEach(function(target) {
                const distance = target - value;
                if (Math.abs(distance) <= threshold && (result === null || Math.abs(distance) < Math.abs(result.distance))) {
                    result = { distance: distance, line: target };
                }
            });
        });
        return result;
    }

    const bestX = best([bounds.left + dx, (bounds.left + bounds.right) / 2 + dx, bounds.right + dx], targets.xs);
    const bestY = best([bounds.top + dy, (bounds.top + bounds.bottom) / 2 + dy, bounds.bottom + dy], targets.ys);

    return {
        dx: dx + (bestX ? bestX.distance : 0),
        dy: dy + (bestY ? bestY.distance : 0),
        lineX: bestX ? bestX.line : null,
        lineY: bestY ? bestY.line : null
    };
}

function showSnapLines(x, y) {
    canvas.querySelectorAll(".snap-line").forEach(function(line) { line.remove(); });

    [["vertical", x], ["horizontal", y]].forEach(function(entry) {
        if (entry[1] === null) return;
        const line = document.createElement("div");
        line.className = "snap-line " + entry[0];
        if (entry[0] === "vertical") line.style.left = entry[1] + "px";
        else line.style.top = entry[1] + "px";
        canvas.appendChild(line);
    });
}

// ----- Reordenar camadas arrastando na lista -----

let draggedLayerShape = null;

function moveShapeInOrder(shape, target) {
    const ordered = getOrderedShapes();
    const from = ordered.indexOf(shape);
    const to = ordered.indexOf(target);
    if (from === -1 || to === -1 || from === to) return false;
    ordered.splice(from, 1);
    ordered.splice(to, 0, shape);
    ordered.forEach(function(item, index) { item.dataset.layer = index + 2; item.style.zIndex = index + 2; });
    normalizeLayers();
    return true;
}

// ==========================================
// ATALHOS DO TECLADO
// ==========================================

document.addEventListener("keydown", function(event) {
    const key = event.key.toLowerCase();
    const activeTag = document.activeElement.tagName;

    const activeElement = document.activeElement;
    const isFileInput = activeTag === "INPUT" && activeElement.type === "file";
    const editing =
        (activeTag === "INPUT" && !isFileInput) ||
        activeTag === "TEXTAREA" ||
        activeTag === "SELECT";

    // O seletor de arquivos mantém o foco depois da escolha da imagem.
    // Nesse caso, Ctrl+Z precisa continuar funcionando no editor.
    if (editing) return;

    if (handleVectorKeys(event)) return;

    if (event.ctrlKey && key === "z") {
        event.preventDefault();
        undo();
    }

    // Atalhos novos: só com o editor visível e sem janela de diálogo aberta.
    if (!editorView.hidden && !document.querySelector(".studio-dialog")) {
        if (event.ctrlKey && key === "g" && selectedShape) {
            event.preventDefault();
            if (event.shiftKey) ungroupSelection();
            else groupSelection();
            return;
        }

        if (event.ctrlKey && key === "a") {
            event.preventDefault();
            selectAllShapes();
            return;
        }

        const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
        if (arrows[event.key] && selectedShape && !event.ctrlKey && !event.metaKey) {
            event.preventDefault();
            const step = event.shiftKey ? 10 : 1;
            nudgeSelection(arrows[event.key][0] * step, arrows[event.key][1] * step);
            return;
        }
    }

    if ((event.key === "Delete" || event.key === "Backspace") && selectedShape && !event.ctrlKey && !event.metaKey && !document.querySelector(".studio-dialog")) {
        event.preventDefault();
        deleteButton.click();
        return;
    }

    if (event.ctrlKey && key === "d") {
        event.preventDefault();
        duplicateSelectedShape();
    }

    if (event.ctrlKey && (key === "y" || (event.shiftKey && key === "z"))) {
        event.preventDefault();
        redo();
    }
});


// ==========================================
// TEXTO E FONTE
// ==========================================

logoName.addEventListener("input", function() {
    logoPreview.textContent = logoName.value || "Sua marca";
    scheduleHistory();
});

logoSize.addEventListener("input", function() {
    applyTextProperty("size", logoSize.value);
});

logoFont.addEventListener("change", function() {
    applyTextProperty("font", logoFont.value);
});


// ==========================================
// EDIÇÃO DO TEXTO SELECIONADO
// ==========================================

function getActiveTextTarget() {
    return selectedShape && selectedShape.dataset.type === "text"
        ? selectedShape
        : logoPreview;
}

function applyTextProperty(property, value) {
    const target = getActiveTextTarget();
    const extra = target !== logoPreview;

    if (property === "color") target.style.color = value;
    if (property === "size") target.style.fontSize = value + "px";
    if (property === "font") target.style.fontFamily = value;
    if (property === "align") target.style.textAlign = value;
    if (property === "weight") target.style.fontWeight = value;
    if (property === "italic") target.style.fontStyle = value ? "italic" : "normal";
    if (property === "spacing") target.style.letterSpacing = value + "px";
    if (property === "lineHeight" && extra) target.style.lineHeight = value;

    if (extra) {
        if (property === "color") target.dataset.color = value;
        if (property === "size") target.dataset.fontSize = value;
        if (property === "font") target.dataset.fontFamily = value;
        if (property === "align") target.dataset.textAlign = value;
        if (property === "weight") target.dataset.fontWeight = value;
        if (property === "italic") target.dataset.italic = String(value);
        if (property === "spacing") target.dataset.letterSpacing = value;
        if (property === "lineHeight") target.dataset.lineHeight = value;
    }
    if (property === "color") logoColor.value = value;
    if (property === "size") {
        logoSize.value = value;
        textSize.value = value;
    }
    if (property === "font") {
        logoFont.value = value;
        textFont.value = value;
    }
    if (property === "spacing") textSpacingValue.textContent = value + " px";
    if (property === "lineHeight") {
        textLineHeightValue.textContent = Number(value).toFixed(2);
        updateSelectionBox();
    }
    if (extra && target.dataset.textMode) renderTextContent(target);
    scheduleHistory();
}

textContent.addEventListener("input", function() {
    const target = getActiveTextTarget();
    if (target === logoPreview) {
        logoPreview.textContent = textContent.value || "Sua marca";
        logoName.value = textContent.value;
    } else {
        target.dataset.text = textContent.value;
        renderTextContent(target);
    }
    renderLayers();
    scheduleHistory();
});
textColor.addEventListener("input", () => applyTextProperty("color", textColor.value));
textSize.addEventListener("input", () => applyTextProperty("size", textSize.value));
textFont.addEventListener("change", () => applyTextProperty("font", textFont.value));
textAlign.addEventListener("change", () => applyTextProperty("align", textAlign.value));
textWeight.addEventListener("change", () => applyTextProperty("weight", textWeight.value));
textItalic.addEventListener("change", () => applyTextProperty("italic", textItalic.checked));
textSpacing.addEventListener("input", () => applyTextProperty("spacing", textSpacing.value));
textLineHeight.addEventListener("input", () => applyTextProperty("lineHeight", textLineHeight.value));


// ==========================================
// SELEÇÃO DE ELEMENTOS
// ==========================================

function updateSelectionBox() {
    if (vectorEdit) {
        selectionBox.hidden = true; // durante a edição de nós quem aparece é a camada de nós
        return;
    }

    const group = getSelectedShapes().filter(function(shape) { return shape.isConnected; });

    if (!group.length) {
        selectionBox.hidden = true;
        return;
    }

    // Um elemento: caixa dele (com alças). Vários: caixa do conjunto, sem alças de redimensionar.
    const bounds = getSelectionBounds(group);

    selectionBox.classList.toggle("multi", group.length > 1);
    selectionBox.style.left = bounds.left + "px";
    selectionBox.style.top = bounds.top + "px";
    selectionBox.style.width = (bounds.right - bounds.left) + "px";
    selectionBox.style.height = (bounds.bottom - bounds.top) + "px";
    selectionBox.hidden = false;
}

function beginResize(event, handle) {
    if (!selectedShape || extraSelection.size || isLocked(selectedShape)) return;
    event.preventDefault();
    event.stopPropagation();

    const rect = canvas.getBoundingClientRect();
    const zoom = Number(zoomRange.value) / 100;
    const direction = handle.dataset.resize;

    resizingShape = selectedShape;
    resizeStart = {
        direction: direction,
        pointerX: event.clientX,
        pointerY: event.clientY,
        width: selectedShape.offsetWidth,
        height: selectedShape.offsetHeight,
        centerX: parseFloat(selectedShape.style.left) || 0,
        centerY: parseFloat(selectedShape.style.top) || 0,
        ratio: selectedShape.offsetWidth / Math.max(1, selectedShape.offsetHeight),
        zoom: zoom
    };

    canvas.setPointerCapture(event.pointerId);
}

function performResize(event) {
    if (!resizingShape || !resizeStart) return;

    const dx = (event.clientX - resizeStart.pointerX) / resizeStart.zoom;
    const dy = (event.clientY - resizeStart.pointerY) / resizeStart.zoom;
    const dir = resizeStart.direction;
    let width = resizeStart.width;
    let height = resizeStart.height;
    let centerX = resizeStart.centerX;
    let centerY = resizeStart.centerY;

    if (dir.includes("e")) { width += dx; centerX += dx / 2; }
    if (dir.includes("w")) { width -= dx; centerX += dx / 2; }
    if (dir.includes("s")) { height += dy; centerY += dy / 2; }
    if (dir.includes("n")) { height -= dy; centerY += dy / 2; }

    // Shift mantém a proporção original enquanto redimensiona.
    if (event.shiftKey && dir.length === 2) {
        const widthChange = Math.abs(width - resizeStart.width) / Math.max(1, resizeStart.width);
        const heightChange = Math.abs(height - resizeStart.height) / Math.max(1, resizeStart.height);
        if (widthChange >= heightChange) {
            height = width / resizeStart.ratio;
            if (dir.includes("n")) centerY = resizeStart.centerY + (resizeStart.height - height) / 2;
            else centerY = resizeStart.centerY + (height - resizeStart.height) / 2;
        } else {
            width = height * resizeStart.ratio;
            if (dir.includes("w")) centerX = resizeStart.centerX + (resizeStart.width - width) / 2;
            else centerX = resizeStart.centerX + (width - resizeStart.width) / 2;
        }
    }

    width = Math.max(12, Math.min(width, canvas.clientWidth * 2));
    height = Math.max(12, Math.min(height, canvas.clientHeight * 2));

    resizingShape.style.width = width + "px";
    resizingShape.style.height = height + "px";
    resizingShape.style.left = centerX + "px";
    resizingShape.style.top = centerY + "px";
    syncGlyphSize(resizingShape);

    updateSelectionBox();
    updateProperties();
    updateCommonPanel();
}

function finishResize() {
    if (!resizingShape) return;
    resizingShape = null;
    resizeStart = null;
    updateSelectionBox();
    recordHistory();
}

function selectShape(shape) {
    if (vectorEdit && vectorEdit.shape !== shape) exitVectorEdit();

    if (selectedShape) {
        selectedShape.classList.remove("selected");
    }
    extraSelection.forEach(function(other) { other.classList.remove("selected"); });
    extraSelection.clear();
    multiProperties.hidden = true;

    logoPreview.style.outline = "none";
    selectedText = false;
    selectedShape = shape;

    if (selectedShape) {
        selectedShape.classList.add("selected");

        emptyProperties.hidden = true;

        if (selectedShape.dataset.type === "text") {
            shapeProperties.hidden = true;
            textProperties.hidden = false;
            updateTextProperties();
        } else {
            shapeProperties.hidden = false;
            textProperties.hidden = true;
            updateProperties();
        }
        const isSelectedImage = selectedShape.dataset.type === "image";
        if (replaceImageButton) replaceImageButton.hidden = !isSelectedImage;
        if (imageEditHint) imageEditHint.hidden = !isSelectedImage;
        updateLayerLabel();

    } else {
        emptyProperties.hidden = false;
        shapeProperties.hidden = true;
        textProperties.hidden = true;
        shapeColor.disabled = false;
        if (replaceImageButton) replaceImageButton.hidden = true;
        if (imageEditHint) imageEditHint.hidden = true;
    }
    updateCommonPanel();
    updatePathPanel();
    renderLayers();
    updateSelectionBox();
}

function selectText() {
    if (selectedShape) {
        selectedShape.classList.remove("selected");
    }

    extraSelection.forEach(function(other) { other.classList.remove("selected"); });
    extraSelection.clear();
    multiProperties.hidden = true;
    commonProperties.hidden = true;

    selectedShape = null;
    selectedText = true;
    selectionBox.hidden = true;

    logoPreview.style.outline = "2px dashed #E9A33B";
    logoPreview.style.outlineOffset = "-2px";

    emptyProperties.hidden = true;
    shapeProperties.hidden = true;
    textProperties.hidden = false;

    updateTextProperties();
}

function updateTextProperties() {
    const isExtraText = selectedShape && selectedShape.dataset.type === "text";
    const target = isExtraText ? selectedShape : logoPreview;
    textContent.value = isExtraText ? (target.dataset.text || target.textContent) : logoPreview.textContent;
    textColor.value = rgbToHex(target.style.color || "#6633ff");
    textSize.value = isExtraText ? (parseInt(target.dataset.fontSize) || 32) : (parseInt(target.style.fontSize) || 48);
    textFont.value = isExtraText ? (target.dataset.fontFamily || "Arial") : (target.style.fontFamily || "Arial");
    textAlign.value = isExtraText ? (target.dataset.textAlign || "center") : (target.style.textAlign || "center");
    textWeight.value = isExtraText ? (target.dataset.fontWeight || "400") : (target.style.fontWeight || "400");
    textItalic.checked = isExtraText ? target.dataset.italic === "true" : target.style.fontStyle === "italic";
    textSpacing.value = isExtraText ? (target.dataset.letterSpacing || "0") : (parseFloat(target.style.letterSpacing) || 0);
    textSpacingValue.textContent = textSpacing.value + " px";
    textLineHeight.disabled = !isExtraText;
    textLineHeight.value = isExtraText && target.dataset.lineHeight ? target.dataset.lineHeight : 1.2;
    textLineHeightValue.textContent = Number(textLineHeight.value).toFixed(2);
    logoSize.value = textSize.value;
    logoFont.value = textFont.value;
}

function rgbToHex(color) {
    if (color.startsWith("#")) return color;

    const values = color.match(/\d+/g);

    if (!values || values.length < 3) {
        return "#6633ff";
    }

    return "#" + values.slice(0, 3).map(function(value) {
        return Number(value).toString(16).padStart(2, "0");
    }).join("");
}


// ==========================================
// ATUALIZAR PROPRIEDADES DAS FORMAS
// ==========================================

function updateProperties() {
    if (!selectedShape) return;

    const width = parseInt(selectedShape.style.width);
    const height = parseInt(selectedShape.style.height);
    const rotation = parseInt(selectedShape.dataset.rotation || 0);

    shapeWidth.value = Math.min(400, Math.max(20, width));
    shapeHeight.value = Math.min(400, Math.max(20, height));
    shapeRotation.value = rotation;

    widthValue.textContent = width + " px";
    heightValue.textContent = height + " px";
    rotationValue.textContent = rotation + "°";

    const isImage = selectedShape.dataset.type === "image";

    shapeColor.disabled = isImage;

    if (!isImage) {
        shapeColor.value = selectedShape.dataset.color;
    }

    updateLayerLabel();
}


// ==========================================
// ADICIONAR FORMAS
// ==========================================

function addShape(type) {
    const dimensions = {
        star: [75, 75],
        rectangle: [130, 75],
        line: [150, 4],
        arrow: [100, 65],
        hexagon: [90, 80]
    };
    const size = dimensions[type] || [65, 65];

    const shape = createShape({
        type: type,
        color: logoColor.value,
        width: size[0] + "px",
        height: size[1] + "px",
        left: canvas.clientWidth / 2 + "px",
        top: canvas.clientHeight / 2 - 80 + "px",
        rotation: "0",
        layer: getOrderedShapes().length + 2
    });

    normalizeLayers();
    selectShape(shape);

    recordHistory();
}

document.querySelectorAll("[data-shape]").forEach(function(button) {
    button.addEventListener("click", function() {
        addShape(button.dataset.shape);
    });
});

// ==========================================
// ADICIONAR TEXTOS INDEPENDENTES
// ==========================================

function addTextElement() {
    const element = createShape({
        type: "text",
        text: "Seu texto",
        color: logoColor.value,
        width: "auto",
        height: "auto",
        left: canvas.clientWidth / 2 + "px",
        top: canvas.clientHeight / 2 + "px",
        rotation: "0",
        layer: getOrderedShapes().length + 2,
        fontFamily: "Arial",
        fontSize: "32",
        fontWeight: "400",
        italic: false,
        letterSpacing: "0",
        textAlign: "center"
    });
    normalizeLayers();
    selectShape(element);
    recordHistory();
    showNotification("Novo texto adicionado!");
}
addTextButton.addEventListener("click", addTextElement);



// ==========================================
// ADICIONAR IMAGENS
// ==========================================

addImageButton.addEventListener("click", function() {
    imageReplacementTarget = null;
    imageInput.click();
});

if (replaceImageButton) {
    replaceImageButton.addEventListener("click", function() {
        if (!selectedShape || selectedShape.dataset.type !== "image") return;
        imageReplacementTarget = selectedShape;
        imageInput.click();
    });
}

imageInput.addEventListener("change", function() {
    const file = imageInput.files[0];

    if (!file) {
        imageReplacementTarget = null;
        return;
    }

    const allowedTypes = [
        "image/png",
        "image/jpeg",
        "image/webp",
        "image/gif"
    ];

    if (!allowedTypes.includes(file.type)) {
        showNotification("Formato de imagem não suportado.");
        imageInput.value = "";
        return;
    }

    const maxSize = 4 * 1024 * 1024;

    if (file.size > maxSize) {
        showNotification("A imagem precisa ter no máximo 4 MB.");
        imageInput.value = "";
        return;
    }

    const reader = new FileReader();

    reader.onload = async function(event) {
        const imageSource = event.target.result;

        // Avisa já na importação se a imagem não vai caber no armazenamento ao salvar o projeto.
        const replacedImage = (imageReplacementTarget && imageReplacementTarget.isConnected && imageReplacementTarget.dataset.type === "image")
            ? (imageReplacementTarget.dataset.src || "")
            : "";
        if (!(await confirmImageFitsStorage(imageSource, replacedImage))) {
            imageReplacementTarget = null;
            return; // desistiu: nada é adicionado nem trocado
        }

        if (imageReplacementTarget && imageReplacementTarget.isConnected && imageReplacementTarget.dataset.type === "image") {
            const target = imageReplacementTarget;
            const imageElement = target.querySelector("img");
            if (imageElement) {
                // Garante um estado anterior imediatamente antes da troca.
                recordHistory();
                imageElement.src = imageSource;
                imageElement.alt = "Imagem personalizada do projeto";
                target.dataset.src = imageSource;
                delete target.dataset.crop; // o recorte pertencia à foto anterior
                applyImageState(target);
                imageReplacementTarget = null;
                imageInput.value = "";
                selectShape(target);
                recordHistory();
                // Devolve o foco ao editor para que Ctrl+Z seja reconhecido.
                if (replaceImageButton) replaceImageButton.focus();
                else canvas.focus();
                showNotification("Imagem do modelo substituída!");
                return;
            }
        }
        imageReplacementTarget = null;

        const image = new Image();

        image.onload = function() {
            let width = image.naturalWidth;
            let height = image.naturalHeight;

            const maxDimension = 220;

            if (width > maxDimension || height > maxDimension) {
                const ratio = Math.min(
                    maxDimension / width,
                    maxDimension / height
                );

                width = Math.round(width * ratio);
                height = Math.round(height * ratio);
            }

            const shape = createShape({
                type: "image",
                src: imageSource,
                color: "#ffffff",
                width: width + "px",
                height: height + "px",
                left: canvas.clientWidth / 2 + "px",
                top: canvas.clientHeight / 2 + "px",
                rotation: "0",
                layer: getOrderedShapes().length + 2
            });

            normalizeLayers();
            selectShape(shape);

            recordHistory();

            showNotification("Imagem adicionada à prancheta!");
        };

        image.onerror = function() {
            showNotification("Não foi possível abrir essa imagem.");
        };

        image.src = imageSource;
    };

    reader.onerror = function() {
        showNotification("Erro ao ler o arquivo.");
    };

    reader.readAsDataURL(file);

    imageInput.value = "";
});


// ==========================================
// ARRASTAR ELEMENTOS
// ==========================================

canvas.addEventListener("pointerdown", function(event) {
    if (event.button !== 0) return; // botão direito/meio não começa arrasto (o direito abre o menu de contexto)
    const resizeHandle = event.target.closest("[data-resize]");
    if (resizeHandle) {
        beginResize(event, resizeHandle);
        return;
    }

    if (event.target === logoPreview) {
        selectText();
        return;
    }

    const shape = event.target.closest(".shape");

    if (!shape) {
        // Shift+clique no vazio não desfaz a seleção por engano.
        if (!event.shiftKey) selectShape(null);
        return;
    }

    if (event.shiftKey) {
        toggleSelection(shape);
        return;
    }

    // Clicar num elemento que já faz parte de uma seleção múltipla arrasta o grupo todo.
    if (!(extraSelection.size > 0 && isInSelection(shape))) selectWithGroup(shape);

    const movable = getSelectedShapes().filter(function(item) { return !isLocked(item); });
    if (!movable.length) return; // travado: só seleciona

    draggingShape = shape;
    dragState = {
        bounds: getSelectionBounds(movable),
        targets: computeSnapTargets(),
        pointerX: event.clientX,
        pointerY: event.clientY,
        zoom: Number(zoomRange.value) / 100,
        items: movable.map(function(item) {
            return { shape: item, x: parseFloat(item.style.left) || 0, y: parseFloat(item.style.top) || 0 };
        })
    };

    canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener("pointermove", function(event) {
    if (resizingShape) {
        performResize(event);
        return;
    }

    if (!draggingShape || !dragState) return;

    let dx = (event.clientX - dragState.pointerX) / dragState.zoom;
    let dy = (event.clientY - dragState.pointerY) / dragState.zoom;

    // O grupo inteiro permanece dentro da prancheta.
    const minDx = Math.max.apply(null, dragState.items.map(function(item) { return -item.x; }));
    const maxDx = Math.min.apply(null, dragState.items.map(function(item) { return canvas.clientWidth - item.x; }));
    const minDy = Math.max.apply(null, dragState.items.map(function(item) { return -item.y; }));
    const maxDy = Math.min.apply(null, dragState.items.map(function(item) { return canvas.clientHeight - item.y; }));
    dx = Math.max(minDx, Math.min(dx, maxDx));
    dy = Math.max(minDy, Math.min(dy, maxDy));

    // Guias inteligentes: encaixa nas bordas/centros da prancheta e dos outros elementos (Alt desliga).
    if (!event.altKey) {
        const snapped = snapDelta(dragState.bounds, dx, dy, dragState.targets, 6 / dragState.zoom);
        dx = Math.max(minDx, Math.min(snapped.dx, maxDx));
        dy = Math.max(minDy, Math.min(snapped.dy, maxDy));
        if (snapToGridInput && snapToGridInput.checked) {
            const grid = Math.max(4, Number(gridSizeInput.value) || 20);
            if (snapped.lineX === null) dx = Math.max(minDx, Math.min(Math.round((dragState.bounds.left + dx) / grid) * grid - dragState.bounds.left, maxDx));
            if (snapped.lineY === null) dy = Math.max(minDy, Math.min(Math.round((dragState.bounds.top + dy) / grid) * grid - dragState.bounds.top, maxDy));
        }
        showSnapLines(snapped.lineX, snapped.lineY);
    } else {
        showSnapLines(null, null);
    }

    dragState.items.forEach(function(item) {
        item.shape.style.left = (item.x + dx) + "px";
        item.shape.style.top = (item.y + dy) + "px";
    });

    updateSelectionBox();
    updateCommonPanel();
});

function stopDragging() {
    if (draggingShape) {
        draggingShape = null;
        dragState = null;
        showSnapLines(null, null);
        recordHistory();
    }
}

canvas.addEventListener("pointerup", function() {
    finishResize();
    stopDragging();
});
canvas.addEventListener("pointercancel", function() {
    finishResize();
    stopDragging();
});


// ==========================================
// COR DOS ELEMENTOS
// ==========================================

function applyColor(color) {
    if (!selectedShape) return;
    if (selectedShape.dataset.type === "image") return;
    if (selectedShape.dataset.gradient && supportsGradient(selectedShape)) return; // com degradê, as cores são as do degradê

    if (selectedShape.dataset.type === "path") {
        selectedShape.dataset.color = color;
        delete selectedShape.dataset.fillNone; // escolher uma cor de preenchimento liga o preenchimento
        renderPathShape(selectedShape);
        updatePathPanel();
        shapeColor.value = color;
        return;
    }

    selectedShape.dataset.color = color;

    if (selectedShape.dataset.type === "star" || selectedShape.dataset.type === "arrow") {
        selectedShape.style.color = color;
    } else if (Number(selectedShape.dataset.strokeWidth) > 0) {
        selectedShape.dataset.strokeColor = color;
        selectedShape.style.borderColor = color;
    } else {
        selectedShape.style.backgroundColor = color;
    }
    if (selectedShape.dataset.type === "hexagon") applyEffects(selectedShape);

    shapeColor.value = color;
}

shapeColor.addEventListener("input", function() {
    applyColor(shapeColor.value);
    scheduleHistory();
});


// ==========================================
// TAMANHO DOS ELEMENTOS
// ==========================================

shapeWidth.addEventListener("input", function() {
    if (!selectedShape) return;

    selectedShape.style.width = shapeWidth.value + "px";
    updateSelectionBox();

    syncGlyphSize(selectedShape);

    widthValue.textContent = shapeWidth.value + " px";

    scheduleHistory();
});

shapeHeight.addEventListener("input", function() {
    if (!selectedShape) return;

    selectedShape.style.height = shapeHeight.value + "px";
    syncGlyphSize(selectedShape);
    updateSelectionBox();
    heightValue.textContent = shapeHeight.value + " px";

    scheduleHistory();
});


// ==========================================
// ROTAÇÃO
// ==========================================

shapeRotation.addEventListener("input", function() {
    if (!selectedShape) return;

    selectedShape.dataset.rotation = shapeRotation.value;

    selectedShape.style.setProperty(
        "--rotation",
        shapeRotation.value + "deg"
    );

    rotationValue.textContent = shapeRotation.value + "°";

    scheduleHistory();
});


// ==========================================
// DUPLICAR ELEMENTO
// ==========================================

function duplicateSelectedShape() {
    if (!selectedShape && selectedText) {
        const newText = createShape({
            type: "text",
            text: logoPreview.textContent,
            color: logoPreview.style.color || "#6633ff",
            width: "auto",
            height: "auto",
            left: canvas.clientWidth / 2 + 18 + "px",
            top: canvas.clientHeight / 2 + 18 + "px",
            rotation: "0",
            layer: getOrderedShapes().length + 2,
            fontFamily: logoPreview.style.fontFamily || "Arial",
            fontSize: String(parseInt(logoPreview.style.fontSize) || 48),
            fontWeight: logoPreview.style.fontWeight || "400",
            italic: logoPreview.style.fontStyle === "italic",
            letterSpacing: String(parseFloat(logoPreview.style.letterSpacing) || 0),
            textAlign: logoPreview.style.textAlign || "center"
        });
        normalizeLayers();
        selectShape(newText);
        recordHistory();
        showNotification("Texto duplicado!");
        return;
    }
    if (!selectedShape) return;

    if (extraSelection.size) {
        duplicateGroup();
        return;
    }

    const item = shapeToItem(selectedShape, 22);

    const newShape = createShape(item);

    normalizeLayers();
    selectShape(newShape);

    recordHistory();

    showNotification("Elemento duplicado!");
}

duplicateButton.addEventListener("click", duplicateSelectedShape);
duplicateTextButton.addEventListener("click", duplicateSelectedShape);


// ==========================================
// ORGANIZAR CAMADAS
// ==========================================

function moveSelectedLayer(position) {
    if (!selectedShape) return;

    const shapes = getOrderedShapes();
    const selectedIndex = shapes.indexOf(selectedShape);

    if (selectedIndex === -1) return;

    if (position === "front") {
        shapes.splice(selectedIndex, 1);
        shapes.push(selectedShape);
    }

    if (position === "back") {
        shapes.splice(selectedIndex, 1);
        shapes.unshift(selectedShape);
    }

    shapes.forEach(function(shape, index) {
        const layer = index + 2;

        shape.dataset.layer = layer;
        shape.style.zIndex = layer;
    });

    updateLayerLabel();
    recordHistory();
}

bringForwardButton.addEventListener("click", function() {
    moveSelectedLayer("front");
});

sendBackwardButton.addEventListener("click", function() {
    moveSelectedLayer("back");
});


// ==========================================
// REMOVER ELEMENTO
// ==========================================

deleteButton.addEventListener("click", deleteSelection);


// ==========================================
// SALVAR PROJETO
// ==========================================

// O botão Salvar tem um único ouvinte, definido na seção "BIBLIOTECA DE PROJETOS"
// (função saveCurrentProject). Antes havia dois ouvintes independentes.


// ==========================================
// EXPORTAÇÃO SVG
// ==========================================

function escapeXML(value) {
    return String(value).replace(/[&<>"']/g, function(character) {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&apos;"
        };

        return entities[character];
    });
}

// Descobre onde o navegador realmente desenhou cada linha dos textos
// (quebras manuais, quebras automáticas por largura e alinhamento), para que
// o SVG/PNG exportado fique igual ao que aparece no editor.
// A medição é feita com zoom 100% e sem rotação, e depois tudo é restaurado.
function measureTextLayouts() {
    const layouts = new Map();
    const textShapes = getOrderedShapes().filter(function(shape) {
        return shape.dataset.type === "text" && !shape.dataset.textMode;
    });
    if (!textShapes.length) return layouts;

    const previousZoom = canvas.style.zoom;
    const previousRotations = textShapes.map(function(shape) {
        return shape.style.getPropertyValue("--rotation");
    });

    const previousFlips = textShapes.map(function(shape) {
        return [shape.style.getPropertyValue("--flip-x"), shape.style.getPropertyValue("--flip-y")];
    });
    canvas.style.zoom = "100%";
    textShapes.forEach(function(shape) {
        shape.style.setProperty("--rotation", "0deg");
        shape.style.setProperty("--flip-x", "1");
        shape.style.setProperty("--flip-y", "1");
    });

    try {
        textShapes.forEach(function(shape) {
            layouts.set(shape, measureTextLines(shape));
        });
    } finally {
        canvas.style.zoom = previousZoom;
        textShapes.forEach(function(shape, index) {
            shape.style.setProperty("--rotation", previousRotations[index]);
            shape.style.setProperty("--flip-x", previousFlips[index][0] || "1");
            shape.style.setProperty("--flip-y", previousFlips[index][1] || "1");
        });
    }

    return layouts;
}

// Devolve as linhas visíveis de um texto, com posição relativa ao centro do elemento.
function measureTextLines(shape) {
    const textNodes = [];
    const walker = document.createTreeWalker(shape, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) textNodes.push(walker.currentNode);
    if (!textNodes.length) return [];

    const box = shape.getBoundingClientRect();
    const centerX = box.left + box.width / 2;
    const centerY = box.top + box.height / 2;
    const range = document.createRange();
    const rawLines = [];
    let current = null;

    textNodes.forEach(function(textNode) {
        const content = textNode.textContent;
        current = null;
        for (let i = 0; i < content.length; i++) {
            if (content[i] === "\n") {
                current = null;
                continue;
            }

            range.setStart(textNode, i);
            range.setEnd(textNode, i + 1);
            const rect = range.getClientRects()[0];
            if (!rect) continue;

            // Mudou a posição vertical = começou uma nova linha.
            if (!current || Math.abs(rect.top - current.top) > rect.height / 2) {
                current = { top: rect.top, bottom: rect.bottom, chars: [] };
                rawLines.push(current);
            }
            current.chars.push({ character: content[i], rect: rect });
        }
    });

    const lines = [];
    rawLines.forEach(function(line) {
        // Tira espaços do começo e do fim da linha (sobram nas quebras automáticas).
        let first = 0;
        let last = line.chars.length - 1;
        while (first <= last && /\s/.test(line.chars[first].character)) first++;
        while (last >= first && /\s/.test(line.chars[last].character)) last--;
        if (first > last) return;

        const kept = line.chars.slice(first, last + 1);
        lines.push({
            text: kept.map(function(item) { return item.character; }).join(""),
            left: kept[0].rect.left - centerX,
            right: kept[kept.length - 1].rect.right - centerX,
            y: (line.top + line.bottom) / 2 - centerY
        });
    });

    return lines;
}

// Onde o editor realmente desenhou o título (h2): linhas, quebras e posição (centro), medidos com zoom 100%.
// Devolve null se o título está oculto/vazio ou se o editor não está visível (não dá para medir).
function measureLogoLayout() {
    if (logoPreview.style.display === "none" || !logoPreview.textContent) return null;

    const previousZoom = canvas.style.zoom;
    canvas.style.zoom = "100%";

    try {
        const box = logoPreview.getBoundingClientRect();
        if (!box.width || !box.height) return null;
        const canvasBox = canvas.getBoundingClientRect();
        const originX = canvasBox.left + canvas.clientLeft;
        const originY = canvasBox.top + canvas.clientTop;
        const lines = measureTextLines(logoPreview);
        if (!lines.length) return null;

        return {
            lines: lines,
            centerX: box.left + box.width / 2 - originX,
            centerY: box.top + box.height / 2 - originY
        };
    } finally {
        canvas.style.zoom = previousZoom;
    }
}

// O SVG final leva junto as fontes importadas que ele usa.
function createSVG() {
    const svg = createSVGMarkup();
    return window.StudioFonts ? window.StudioFonts.embed(svg) : svg;
}

function createSVGMarkup() {
    const textLayouts = measureTextLayouts();
    const logoLayout = measureLogoLayout();
    const width = parseInt(canvas.dataset.artboardWidth || canvas.clientWidth);
    const height = parseInt(canvas.dataset.artboardHeight || canvas.clientHeight);

    const text = escapeXML(logoPreview.textContent);
    const textColor = logoPreview.style.color || "#6633ff";
    const fontSize = parseFloat(logoPreview.style.fontSize) || 48;
    const fontFamily = escapeXML(logoPreview.style.fontFamily || "Arial");

    const alignment = logoPreview.style.textAlign || "center";

    const textAnchor =
        alignment === "left" ? "start" :
        alignment === "right" ? "end" : "middle";

    const textX =
        alignment === "left" ? 20 :
        alignment === "right" ? width - 20 : width / 2;

    let backgroundSVG = "";

    if (!transparentBackground.checked) {
        backgroundSVG = `
            <rect
                width="100%"
                height="100%"
                fill="${canvasBackground.value}"
            />
        `;
    }

    // Título: uma <text> por linha, na posição medida no editor (quebras e posição do modelo respeitadas).
    const logoTextAttributes =
        'dominant-baseline="central" xml:space="preserve" fill="' + escapeXML(textColor) + '"' +
        ' font-family="' + fontFamily + '" font-size="' + fontSize + '"' +
        ' font-weight="' + escapeXML(logoPreview.style.fontWeight || "400") + '"' +
        ' font-style="' + escapeXML(logoPreview.style.fontStyle || "normal") + '"' +
        ' letter-spacing="' + (parseFloat(logoPreview.style.letterSpacing) || 0) + '"';
    let logoSVG = "";

    if (logoPreview.style.display !== "none" && logoPreview.textContent) {
        if (logoLayout) {
            logoLayout.lines.forEach(function(line) {
                const lineX = logoLayout.centerX + (alignment === "left" ? line.left : alignment === "right" ? line.right : (line.left + line.right) / 2);
                logoSVG += '<text x="' + lineX + '" y="' + (logoLayout.centerY + line.y) + '" text-anchor="' + textAnchor + '" ' + logoTextAttributes + '>' + escapeXML(line.text) + '</text>';
            });
        } else {
            logoSVG = '<text x="' + textX + '" y="' + (height / 2) + '" text-anchor="' + textAnchor + '" ' + logoTextAttributes + '>' + text + '</text>';
        }
    }

    let shapesSVG = "";

    getOrderedShapes().forEach(function(shape) {
        if (shape.dataset.hidden === "true") return; // camadas ocultas não são exportadas
        const type = shape.dataset.type;
        const shapeStart = shapesSVG.length;

        const x = parseFloat(shape.style.left);
        const y = parseFloat(shape.style.top);

        const shapeWidth = parseFloat(shape.style.width);
        const shapeHeight = parseFloat(shape.style.height);

        const color = escapeXML(shape.dataset.color || "#6633ff");
        const rotation = parseFloat(shape.dataset.rotation || 0);

        const flipScaleX = shape.dataset.flipX === "true" ? -1 : 1;
        const flipScaleY = shape.dataset.flipY === "true" ? -1 : 1;
        const transform = `translate(${x} ${y}) rotate(${rotation})` + (flipScaleX === -1 || flipScaleY === -1 ? ` scale(${flipScaleX} ${flipScaleY})` : "");
        const gradientPaintResult = svgGradientPaint(shape, shapeWidth, shapeHeight, color);
        const fill = gradientPaintResult.paint;
        shapesSVG += gradientPaintResult.defs;

        const strokeWidth = parseFloat(shape.dataset.strokeWidth) || 0;
        const strokeColor = escapeXML(shape.dataset.strokeColor || shape.dataset.color || "#6633ff");
        const outlineSpec = strokeWidth > 0 ? null : strokeSpec(shape);
        const outlineAttrs = outlineSpec ? strokeOutlineAttrs(outlineSpec) : "";

        if (type === "circle") {
            if (strokeWidth > 0) {
                // O traço fica por dentro da caixa (como o border-box do editor).
                shapesSVG += `<ellipse cx="0" cy="0" rx="${(shapeWidth - strokeWidth) / 2}" ry="${(shapeHeight - strokeWidth) / 2}" fill="none" stroke="${strokeColor}" stroke-width="${strokeWidth}" transform="${transform}" />`;
            } else {
                shapesSVG += `
                <ellipse
                    cx="0"
                    cy="0"
                    rx="${shapeWidth / 2}"
                    ry="${shapeHeight / 2}"
                    fill="${fill}"${outlineAttrs}
                    transform="${transform}"
                />
            `;
            }
        }

        if (type === "square" && strokeWidth > 0) {
            shapesSVG += `<rect x="${(-shapeWidth + strokeWidth) / 2}" y="${(-shapeHeight + strokeWidth) / 2}" width="${shapeWidth - strokeWidth}" height="${shapeHeight - strokeWidth}" rx="5" fill="none" stroke="${strokeColor}" stroke-width="${strokeWidth}" transform="${transform}" />`;
        } else if (type === "square") {
            shapesSVG += `
                <rect
                    x="${-shapeWidth / 2}"
                    y="${-shapeHeight / 2}"
                    width="${shapeWidth}"
                    height="${shapeHeight}"
                    rx="5"
                    fill="${fill}"${outlineAttrs}
                    transform="${transform}"
                />
            `;
        }

        if (type === "rectangle" || type === "hexagon") {
            if (type === "rectangle" && strokeWidth > 0) {
                shapesSVG += `<rect x="${(-shapeWidth + strokeWidth) / 2}" y="${(-shapeHeight + strokeWidth) / 2}" width="${shapeWidth - strokeWidth}" height="${shapeHeight - strokeWidth}" rx="3" fill="none" stroke="${strokeColor}" stroke-width="${strokeWidth}" transform="${transform}" />`;
            } else if (type === "rectangle") {
                shapesSVG += `<rect x="${-shapeWidth / 2}" y="${-shapeHeight / 2}" width="${shapeWidth}" height="${shapeHeight}" rx="3" fill="${fill}"${outlineAttrs} transform="${transform}" />`;
            } else {
                const points = `${-shapeWidth * 0.25},${-shapeHeight / 2} ${shapeWidth * 0.25},${-shapeHeight / 2} ${shapeWidth / 2},0 ${shapeWidth * 0.25},${shapeHeight / 2} ${-shapeWidth * 0.25},${shapeHeight / 2} ${-shapeWidth / 2},0`;
                shapesSVG += `<polygon points="${points}" fill="${fill}"${outlineAttrs} transform="${transform}" />`;
            }
        }

        if (type === "path") {
            const pathData = parsePath(shape);
            const fillNone = shape.dataset.fillNone === "true";
            shapesSVG += `<path d="${pathToD(pathData, shapeWidth, shapeHeight, -shapeWidth / 2, -shapeHeight / 2)}" fill="${fillNone ? "none" : fill}" stroke="${strokeWidth > 0 ? strokeColor : "none"}" stroke-width="${strokeWidth}"${strokeExtraAttrs(strokeSpec(shape))} fill-rule="evenodd" transform="${transform}" />`;
        }

        if (type === "line") {
            shapesSVG += `<line x1="${-shapeWidth / 2}" y1="0" x2="${shapeWidth / 2}" y2="0" stroke="${color}" stroke-width="${Math.max(2, shapeHeight)}" stroke-linecap="round" transform="${transform}" />`;
        }

        if (type === "arrow") {
            shapesSVG += `<text x="0" y="0" text-anchor="middle" dominant-baseline="central" font-family="Arial" font-size="${shapeHeight}" fill="${color}" transform="${transform}">➜</text>`;
        }

        if (type === "star") {
            shapesSVG += `
                <text
                    x="0"
                    y="0"
                    text-anchor="middle"
                    dominant-baseline="central"
                    font-family="Arial"
                    font-size="${shapeWidth}"
                    fill="${color}"
                    transform="${transform}"
                >★</text>
            `;
        }

        if (type === "text") {
            const family = escapeXML(shape.dataset.fontFamily || "Arial");
            const size = parseFloat(shape.dataset.fontSize || 32);
            const weight = shape.dataset.fontWeight || "400";
            const italic = shape.dataset.italic === "true" ? "italic" : "normal";
            const spacing = parseFloat(shape.dataset.letterSpacing || 0);
            const align = shape.dataset.textAlign || "center";
            const anchor = align === "left" ? "start" : align === "right" ? "end" : "middle";
            const textAttributes = `text-anchor="${anchor}" dominant-baseline="central" xml:space="preserve" fill="${color}" font-family="${family}" font-size="${size}" font-weight="${escapeXML(weight)}" font-style="${italic}" letter-spacing="${spacing}"${textExtraSVGAttrs(shape)}`;
            const lines = textLayouts.get(shape) || [];

            if (shape.dataset.textMode && parseTextGeom(shape)) {
                svgEffectCounter++;
                const inner = textSvgInner(shape, shapeWidth, shapeHeight, "x" + svgEffectCounter);
                shapesSVG += `<g transform="${transform} translate(${-shapeWidth / 2} ${-shapeHeight / 2})">${inner.markup}</g>`;
            } else if (lines.length) {
                // Uma <text> por linha, na posição exata em que o editor desenhou.
                shapesSVG += `<g transform="${transform}">`;
                lines.forEach(function(line) {
                    const lineX = align === "left" ? line.left : align === "right" ? line.right : (line.left + line.right) / 2;
                    shapesSVG += `<text x="${lineX}" y="${line.y}" ${textAttributes}>${escapeXML(applyTextTransformString(shape, line.text))}</text>`;
                });
                shapesSVG += `</g>`;
            } else {
                // Plano B (não deveria acontecer): texto numa linha só, como antes.
                const content = escapeXML(shape.dataset.text || shape.textContent);
                shapesSVG += `<text x="0" y="0" ${textAttributes} transform="${transform}">${content}</text>`;
            }
        }

        if (type === "image") {
            svgEffectCounter++;
            shapesSVG += imageExportMarkup(shape, transform, shapeWidth, shapeHeight, svgEffectCounter);
        }

        if (shape.dataset.mask || shape.dataset.fade) {
            svgEffectCounter++;
            shapesSVG = shapesSVG.slice(0, shapeStart) + wrapShapeMasksSVG(shape, shapesSVG.slice(shapeStart), transform, shapeWidth, shapeHeight, svgEffectCounter);
        }

        // Se o elemento tem transparência (ex.: escurecimento das fotos dos modelos),
        // embrulha o que foi gerado para ele num grupo com a mesma opacidade do editor.
        let exportShadow = parseShadow(shape);
        if (exportShadow) {
            // No editor o filtro acompanha o giro/espelhamento do elemento; na exportação ele fica fora da transformação,
            // então o deslocamento da sombra é girado aqui para dar o mesmo resultado.
            const radians = rotation * Math.PI / 180;
            const localX = exportShadow.x * flipScaleX, localY = exportShadow.y * flipScaleY;
            exportShadow = Object.assign({}, exportShadow, {
                x: localX * Math.cos(radians) - localY * Math.sin(radians),
                y: localX * Math.sin(radians) + localY * Math.cos(radians)
            });
            svgEffectCounter++;
            const filterId = "sd" + svgEffectCounter;
            shapesSVG =
                shapesSVG.slice(0, shapeStart) +
                shadowFilterSVG(exportShadow, filterId, width, height) +
                `<g filter="url(#${filterId})">` +
                shapesSVG.slice(shapeStart) +
                `</g>`;
        }

        const opacity = parseFloat(shape.dataset.opacity);
        if (opacity >= 0 && opacity < 1) {
            shapesSVG =
                shapesSVG.slice(0, shapeStart) +
                `<g opacity="${opacity}">` +
                shapesSVG.slice(shapeStart) +
                `</g>`;
        }

        if (validBlend(shape.dataset.blend)) {
            shapesSVG =
                shapesSVG.slice(0, shapeStart) +
                `<g style="mix-blend-mode:${validBlend(shape.dataset.blend)}">` +
                shapesSVG.slice(shapeStart) +
                `</g>`;
        }
    });

    return `
        <svg
            xmlns="http://www.w3.org/2000/svg"
            xmlns:xlink="http://www.w3.org/1999/xlink"
            width="${width}"
            height="${height}"
            viewBox="0 0 ${width} ${height}"
        >
            ${backgroundSVG}

            ${logoSVG}

            ${shapesSVG}
        </svg>
    `;
}


// ==========================================
// BAIXAR ARQUIVOS
// ==========================================

function downloadFile(content, type, filename) {
    const blob = new Blob([content], {
        type: type
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = filename;

    link.click();

    setTimeout(function() {
        URL.revokeObjectURL(url);
    }, 1000);
}


// ==========================================
// EXPORTAR SVG
// ==========================================

// Fotos que vêm de um link da internet (como as dos modelos) não aparecem num
// SVG/PNG exportado, porque o navegador não carrega links externos ali dentro.
// Então baixamos cada foto e a colocamos dentro do próprio arquivo (base64).
// Se alguma foto não puder ser baixada, a exportação continua sem ela e avisamos.
let embedImagesFailed = false;
const EMBED_WARNING = "Atenção: uma ou mais fotos de modelo não puderam ser baixadas (sem internet?) e NÃO estão no arquivo exportado. Conecte-se e exporte de novo.";

async function embedExternalImages(svg) {
    const links = new Set();
    svg.replace(/href="(https?:\/\/[^"]+)"/g, function(match, link) {
        links.add(link);
        return match;
    });

    let failed = false;

    for (const link of links) {
        try {
            // O link no SVG está "escapado" (& vira &amp;); volta ao original para baixar.
            const realLink = link.replace(/&amp;/g, "&");
            const response = await fetch(realLink);
            if (!response.ok) throw new Error("HTTP " + response.status);

            const blob = await response.blob();
            const dataURL = await new Promise(function(resolve, reject) {
                const reader = new FileReader();
                reader.onload = function() { resolve(reader.result); };
                reader.onerror = reject;
                reader.readAsDataURL(blob);
            });

            svg = svg.split('href="' + link + '"').join('href="' + dataURL + '"');
        } catch (error) {
            failed = true;
        }
    }

    embedImagesFailed = failed;

    return svg;
}

exportSVGButton.addEventListener("click", async function() {
    const svg = await embedExternalImages(createSVG());

    downloadFile(
        svg,
        "image/svg+xml;charset=utf-8",
        "studio-design.svg"
    );

    if (embedImagesFailed) showNotification(EMBED_WARNING, 9000);
    else showNotification("Arquivo SVG exportado!");
});


// ==========================================
// EXPORTAR PNG
// ==========================================

exportPNGButton.addEventListener("click", async function() {
    const svg = await embedExternalImages(createSVG());

    const blob = new Blob([svg], {
        type: "image/svg+xml;charset=utf-8"
    });

    const url = URL.createObjectURL(blob);
    const image = new Image();

    image.onload = function() {
        const outputCanvas = document.createElement("canvas");
        const scale = 2;

        const exportWidth = parseInt(canvas.dataset.artboardWidth || canvas.clientWidth);
        const exportHeight = parseInt(canvas.dataset.artboardHeight || canvas.clientHeight);
        outputCanvas.width = exportWidth * scale;
        outputCanvas.height = exportHeight * scale;

        const context = outputCanvas.getContext("2d");

        context.scale(scale, scale);
        context.drawImage(image, 0, 0);

        outputCanvas.toBlob(function(pngBlob) {
            if (!pngBlob) {
                showNotification("Não foi possível exportar o PNG.");
                URL.revokeObjectURL(url);
                return;
            }

            const pngURL = URL.createObjectURL(pngBlob);
            const link = document.createElement("a");

            link.href = pngURL;
            link.download = "studio-design.png";

            link.click();

            setTimeout(function() {
                URL.revokeObjectURL(pngURL);
                URL.revokeObjectURL(url);
            }, 1000);

            if (embedImagesFailed) showNotification(EMBED_WARNING, 9000);
            else showNotification("Imagem PNG exportada!");

        }, "image/png");
    };

    image.onerror = function() {
        URL.revokeObjectURL(url);
        showNotification("Erro ao gerar a imagem.");
    };

    image.src = url;
});


// ==========================================
// FORMATOS E TAMANHOS DA PRANCHETA
// ==========================================

const artboardFormats = {
    landscape: [1200, 800],
    businessCard: [1063, 591],
    portrait: [800, 1200],
    square: [1000, 1000],
    story: [1080, 1920],
    post: [1080, 1080],
    banner: [1600, 600]
};

function setArtboardSize(width, height, saveToHistory = true) {
    width = Math.max(200, Math.min(3000, Number(width) || 1200));
    height = Math.max(200, Math.min(3000, Number(height) || 800));

    canvas.dataset.artboardWidth = width;
    canvas.dataset.artboardHeight = height;
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    canvas.style.maxWidth = "none";
    canvas.style.minHeight = "0";

    artboardWidthInput.value = width;
    artboardHeightInput.value = height;

    if (saveToHistory) scheduleHistory();
}


// ==========================================
// MODELOS INICIAIS DE LOGO
// ==========================================

const logoTemplateSelect = document.getElementById("logoTemplate");
const applyLogoTemplateButton = document.getElementById("applyLogoTemplate");

async function applyLogoTemplate(template) {
    const brand = (logoName.value || "SUA MARCA").trim().toUpperCase();
    const accent = logoColor.value || "#6633ff";

    const confirmed = await studioConfirm({
        title: "Aplicar modelo de logo",
        message: "Aplicar este modelo vai substituir os elementos atuais da prancheta. Deseja continuar?",
        confirmText: "Aplicar modelo"
    });
    if (!confirmed) return;

    getOrderedShapes().forEach(function(shape) { shape.remove(); });
    selectShape(null);
    selectedText = false;

    setArtboardSize(1000, 1000, false);
    artboardPreset.value = "square";
    customArtboard.hidden = true;
    transparentBackground.checked = false;
    canvasBackground.value = "#ffffff";
    applyBackground();

    logoPreview.textContent = brand;
    logoPreview.style.color = accent;
    logoPreview.style.fontSize = template === "wordmark" ? "76px" : "64px";
    logoPreview.style.fontFamily = template === "minimal" ? "Arial" : "Georgia";
    logoPreview.style.fontWeight = template === "minimal" ? "400" : "700";
    logoPreview.style.fontStyle = "normal";
    logoPreview.style.letterSpacing = template === "minimal" ? "5px" : "1px";
    logoPreview.style.textAlign = "center";
    logoPreview.style.position = "absolute";
    logoPreview.style.left = "0";
    logoPreview.style.right = "0";
    logoPreview.style.margin = "0 auto";
    logoPreview.style.top = template === "emblem" ? "560px" : "440px";

    if (template === "emblem") {
        createShape({
            type: "circle", color: accent, width: "250px", height: "250px",
            left: "375px", top: "260px", rotation: "0", layer: 2,
            strokeWidth: 8, strokeColor: accent
        });
        createShape({
            type: "star", color: accent, width: "104px", height: "104px",
            left: "448px", top: "333px", rotation: "0", layer: 3
        });
    } else if (template === "minimal") {
        createShape({
            type: "line", color: accent, width: "180px", height: "5px",
            left: "410px", top: "610px", rotation: "0", layer: 2
        });
    }

    logoName.value = brand;
    logoColor.value = accent;
    logoSize.value = parseInt(logoPreview.style.fontSize, 10);
    logoFont.value = logoPreview.style.fontFamily;

    normalizeLayers();
    renderLayers();
    recordHistory();
    showNotification("Modelo aplicado! Agora personalize textos, formas e cores.");
}

if (applyLogoTemplateButton) {
    applyLogoTemplateButton.addEventListener("click", function() {
        applyLogoTemplate(logoTemplateSelect.value);
    });
}

artboardPreset.addEventListener("change", function() {
    const format = artboardPreset.value;
    customArtboard.hidden = format !== "custom";

    if (artboardFormats[format]) {
        setArtboardSize(artboardFormats[format][0], artboardFormats[format][1]);
        showNotification("Formato da prancheta atualizado!");
    }
});

applyArtboardSizeButton.addEventListener("click", function() {
    setArtboardSize(artboardWidthInput.value, artboardHeightInput.value);
    showNotification("Tamanho personalizado aplicado!");
});

showGridInput.addEventListener("change", function() {
    canvas.classList.toggle("show-grid", showGridInput.checked);
});

if (!canvas.dataset.artboardWidth) {
    setArtboardSize(1200, 800, false);
    artboardPreset.value = "landscape";
}

zoomRange.value = "70";
canvas.style.zoom = "70%";
zoomValue.textContent = "70%";

// ==========================================
// CARREGAR PROJETO SALVO
// ==========================================

async function loadProject() {
    try {
        const currentId = localStorage.getItem(CURRENT_PROJECT_KEY);

        if (currentId) {
            const project = getSavedProjects().find(function(item) {
                return item.id === currentId;
            });

            if (project) {
                await Store.prepareToOpen(project);
                restoreState(JSON.stringify(project.state));
                currentProjectId = project.id;
                resetHistory(); // o desfazer/refazer começa neste projeto
                return;
            }

            localStorage.removeItem(CURRENT_PROJECT_KEY);
        }

        // Plano B: se a migração do slot antigo não foi possível (ex.: armazenamento cheio),
        // o conteúdo antigo continua sendo carregado, só sem vínculo com a biblioteca.
        const legacy = localStorage.getItem(LEGACY_SLOT_KEY);
        if (legacy) {
            restoreState(legacy);
            resetHistory();
        }

    } catch (error) {
        console.error("Erro ao carregar o projeto:", error);
        showNotification("Não foi possível carregar o projeto.");
    }
}


// ==========================================
// ZOOM DA PRANCHETA
// ==========================================

zoomRange.addEventListener("input", function() {
    const value = Number(zoomRange.value);
    canvas.style.zoom = value + "%";
    zoomValue.textContent = value + "%";
    if (typeof renderRulers === "function") renderRulers();
});

// ==========================================
// INICIALIZAÇÃO
// ==========================================

logoPreview.style.pointerEvents = "auto";
logoPreview.style.cursor = "pointer";

applyBackground();
normalizeLayers();
renderLayers();
updateTextProperties();
recordHistory();

// ==========================================
// NAVEGAÇÃO DO STUDIO DESIGN
// ==========================================

const dashboardView = document.getElementById("dashboardView");
const editorTopbar = document.querySelector(".app-editor-topbar");
const editorView = document.querySelector(".app-editor-view");
const homePage = document.getElementById("homePage");
const projectsPage = document.getElementById("projectsPage");
const modelsPage = document.getElementById("modelsPage");

function showDashboardPage(page) {
    dashboardView.hidden = false;
    editorTopbar.hidden = true;
    editorView.hidden = true;

    homePage.hidden = page !== "home";
    projectsPage.hidden = page !== "projects";
    if (modelsPage) modelsPage.hidden = page !== "models";

    document.querySelectorAll(".dashboard-nav").forEach(function(button) {
        button.classList.toggle("active", button.dataset.page === page);
    });

    if (page === "home") renderDashboardProjects("homeProjects", 10);
    if (page === "projects") renderDashboardProjects("allProjects");
    if (page === "models") updateModelsGallery();
    window.scrollTo(0, 0);
}

function openStudioEditor() {
    dashboardView.hidden = true;
    editorTopbar.hidden = false;
    editorView.hidden = false;
    window.scrollTo(0, 0);
    // As réguas só podem ser medidas com o editor visível (antes ficavam deslocadas até redimensionar a janela).
    renderRulers();
    requestAnimationFrame(renderRulers);
    if (window.refreshProjectTitle) window.refreshProjectTitle();
}

// Gera um ID único (que ainda não existe em "taken": Set de IDs ou lista de projetos).
function generateProjectId(taken) {
    function exists(id) {
        if (taken instanceof Set) return taken.has(id);
        return Array.isArray(taken) && taken.some(function(project) { return project.id === id; });
    }

    let id;
    do {
        id = (window.crypto && typeof window.crypto.randomUUID === "function")
            ? window.crypto.randomUUID()
            : "p-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
    } while (exists(id));

    return id;
}

// ==========================================
// ARMAZENAMENTO DA BIBLIOTECA (IndexedDB, com plano B em localStorage)
// ==========================================
// IndexedDB "studioDesign": "projects" (um registro por projeto, com referências de imagem),
// "images" (cada imagem uma única vez, pela chave de conteúdo) e "meta" (estado da migração).
// Tudo continua 100% local no navegador. Se o IndexedDB não estiver disponível (ou a migração
// falhar), o Studio Design continua funcionando como antes, com localStorage.
// O ponteiro do projeto aberto (CURRENT_PROJECT_KEY) continua em localStorage: é minúsculo.

const IDB_NAME = "studioDesign";
const IDB_VERSION = 1;

const Store = {
    ready: false,       // true depois da inicialização (com IndexedDB ou plano B)
    backend: "local",   // "idb" | "local"
    db: null,
    cache: [],          // projetos (estado com referências), mais recentes primeiro
    persisted: new Set(), // chaves de imagem que já estão no banco
    notice: null        // aviso para o usuário gerado durante a inicialização
};

// ----- Utilidades do IndexedDB -----

function idbRequest(request) {
    return new Promise(function(resolve, reject) {
        request.onsuccess = function() { resolve(request.result); };
        request.onerror = function() { reject(request.error || new Error("Falha de leitura/gravação no IndexedDB.")); };
    });
}

// Executa "work" dentro de UMA transação e só resolve quando o navegador confirma o término (oncomplete).
function idbRun(storeNames, mode, work) {
    return new Promise(function(resolve, reject) {
        let tx;
        let result;
        let failed = false;

        try {
            tx = Store.db.transaction(storeNames, mode);
        } catch (error) {
            reject(error);
            return;
        }

        tx.oncomplete = function() { if (!failed) resolve(result); };
        tx.onerror = function() { failed = true; reject(tx.error || new Error("Falha na transação do IndexedDB.")); };
        tx.onabort = function() { failed = true; reject(tx.error || new Error("Transação do IndexedDB cancelada.")); };

        const stores = storeNames.map(function(name) { return tx.objectStore(name); });

        Promise.resolve().then(function() {
            return work.apply(null, stores);
        }).then(function(value) {
            result = value;
        }, function(error) {
            failed = true;
            try { tx.abort(); } catch (abortError) { /* já encerrada */ }
            reject(error);
        });
    });
}

function idbOpen() {
    return new Promise(function(resolve, reject) {
        if (!window.indexedDB) { reject(new Error("IndexedDB indisponível neste navegador.")); return; }

        let settled = false;
        const timer = setTimeout(function() {
            if (!settled) { settled = true; reject(new Error("O IndexedDB não respondeu a tempo.")); }
        }, 8000);

        function done(fn, value) {
            if (settled) {
                if (fn === resolve && value && value.close) value.close();
                return;
            }
            settled = true;
            clearTimeout(timer);
            fn(value);
        }

        let request;
        try {
            request = indexedDB.open(IDB_NAME, IDB_VERSION);
        } catch (error) {
            done(reject, error);
            return;
        }

        request.onupgradeneeded = function() {
            const db = request.result;
            if (!db.objectStoreNames.contains("projects")) db.createObjectStore("projects", { keyPath: "id" });
            if (!db.objectStoreNames.contains("images")) db.createObjectStore("images", { keyPath: "key" });
            if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta", { keyPath: "key" });
        };
        request.onsuccess = function() {
            const db = request.result;
            db.onversionchange = function() { db.close(); };
            done(resolve, db);
        };
        request.onerror = function() { done(reject, request.error || new Error("Não foi possível abrir o IndexedDB.")); };
        request.onblocked = function() { done(reject, new Error("A abertura do IndexedDB foi bloqueada por outra aba.")); };
    });
}

function cloneJSON(value) {
    return JSON.parse(JSON.stringify(value));
}

// Grava um projeto (e as imagens novas dele) numa única transação e depois LÊ DE VOLTA para conferir.
async function idbWriteProject(record) {
    const keys = collectImageKeys(record.state);
    const newKeys = keys.filter(function(key) { return !Store.persisted.has(key); });

    keys.forEach(function(key) {
        if (imageRegistry.get(key) === undefined) throw new Error("Imagem do projeto indisponível na memória (" + key + ").");
    });

    await idbRun(["projects", "images"], "readwrite", async function(projectStore, imageStore) {
        for (let index = 0; index < newKeys.length; index++) {
            const key = newKeys[index];
            const existing = await idbRequest(imageStore.get(key));
            if (existing === undefined) {
                await idbRequest(imageStore.put({ key: key, data: imageRegistry.get(key) }));
            } else if (existing.data !== imageRegistry.get(key)) {
                throw new Error("Conflito de chave de imagem (" + key + ").");
            }
        }
        await idbRequest(projectStore.put(record));
    });

    // Conferência: o que foi gravado é exatamente o que se pretendia gravar?
    const check = await idbRun(["projects", "images"], "readonly", async function(projectStore, imageStore) {
        const stored = await idbRequest(projectStore.get(record.id));
        let imagesOk = true;
        for (let index = 0; index < keys.length; index++) {
            const image = await idbRequest(imageStore.get(keys[index]));
            if (!image || image.data !== imageRegistry.get(keys[index])) imagesOk = false;
        }
        return { stored: stored, imagesOk: imagesOk };
    });

    if (!check.stored || JSON.stringify(check.stored) !== JSON.stringify(record) || !check.imagesOk) {
        throw new Error("O navegador não confirmou a gravação do projeto.");
    }

    keys.forEach(function(key) { Store.persisted.add(key); });
}

// Remove o projeto e todas as imagens que deixaram de ser usadas, na MESMA transação
// (lendo os projetos do banco, não da memória: seguro mesmo com duas abas abertas).
async function idbDeleteProject(id) {
    await idbRun(["projects", "images"], "readwrite", async function(projectStore, imageStore) {
        await idbRequest(projectStore.delete(id));
        const remaining = await idbRequest(projectStore.getAll());
        const used = new Set();
        remaining.forEach(function(project) {
            collectImageKeys(project.state).forEach(function(key) { used.add(key); });
        });
        const allKeys = await idbRequest(imageStore.getAllKeys());
        for (let index = 0; index < allKeys.length; index++) {
            if (!used.has(allKeys[index])) {
                await idbRequest(imageStore.delete(allKeys[index]));
                Store.persisted.delete(allKeys[index]);
            }
        }
    });

    const stillThere = await idbRun(["projects"], "readonly", function(projectStore) {
        return idbRequest(projectStore.get(id));
    });
    if (stillThere) throw new Error("O navegador não confirmou a exclusão do projeto.");
}

async function idbReadAll() {
    const result = await idbRun(["projects", "images"], "readonly", async function(projectStore, imageStore) {
        const projects = await idbRequest(projectStore.getAll());
        const imageKeys = await idbRequest(imageStore.getAllKeys());
        return { projects: projects, imageKeys: imageKeys };
    });

    Store.persisted = new Set(result.imageKeys);

    return result.projects.slice().sort(function(a, b) {
        return (b.seq || 0) - (a.seq || 0);
    }).map(function(record) {
        return { id: record.id, name: record.name, updatedAt: record.updatedAt, seq: record.seq || 0, state: record.state, thumb: record.thumb || "" };
    });
}

// Traz para a memória as imagens de um projeto que ainda não foram carregadas.
async function idbLoadImagesFor(state) {
    const missing = collectImageKeys(state).filter(function(key) { return !imageRegistry.has(key); });
    if (!missing.length) return;

    const images = await idbRun(["images"], "readonly", async function(imageStore) {
        const found = [];
        for (let index = 0; index < missing.length; index++) {
            found.push(await idbRequest(imageStore.get(missing[index])));
        }
        return found;
    });

    images.forEach(function(image, index) {
        if (!image || typeof image.data !== "string") {
            throw new Error("Uma imagem do projeto não foi encontrada no armazenamento (" + missing[index] + ").");
        }
        imageRegistry.set(missing[index], image.data);
        imageSourceKeys.set(image.data, missing[index]);
    });
}

// ----- Plano B: localStorage (formato antigo: imagens dentro do JSON do projeto) -----

function normalizeLegacyProjects(saved) {
    const usedIds = new Set();
    let idsChanged = false;

    const projects = saved.filter(function(project) {
        return project && typeof project === "object" && project.state;
    }).map(function(project, position) {
        // Projetos antigos sem ID (ou com ID repetido) recebem um ID único e ESTÁVEL (derivado da posição,
        // não aleatório): repetir a migração depois de uma interrupção gera exatamente os mesmos IDs.
        let id = project.id ? String(project.id) : "";
        if (!id || usedIds.has(id)) {
            let attempt = position;
            do { id = "legado-" + attempt; attempt++; } while (usedIds.has(id));
            idsChanged = true;
        }
        usedIds.add(id);

        return {
            id: id,
            name: String(project.name || "Projeto sem nome"),
            updatedAt: String(project.updatedAt || ""),
            state: project.state,
            thumb: typeof project.thumb === "string" ? project.thumb : ""
        };
    });

    return { projects: projects, idsChanged: idsChanged };
}

function localReadProjects() {
    try {
        const saved = JSON.parse(localStorage.getItem(PROJECTS_KEY) || "[]");
        if (!Array.isArray(saved)) return [];

        // Os IDs de projetos antigos sem ID são determinísticos: não é preciso gravar nada só por ler.
        const normalized = normalizeLegacyProjects(saved);

        return normalized.projects.map(function(project) {
            return Object.assign({}, project, { state: tokenizeState(cloneJSON(project.state)) });
        });
    } catch (error) {
        console.error("Erro ao ler a biblioteca:", error);
        return [];
    }
}

// Grava a lista inteira em localStorage (expandindo as referências de volta para imagens).
function localWriteProjects(projects) {
    const plain = projects.map(function(project) {
        return {
            id: project.id,
            name: project.name,
            updatedAt: project.updatedAt,
            state: expandState(cloneJSON(project.state)),
            thumb: project.thumb || ""
        };
    });
    const json = JSON.stringify(plain);

    try {
        localStorage.setItem(PROJECTS_KEY, json);
    } catch (error) {
        error.neededChars = json.length; // quanto a biblioteca precisaria ocupar (para a mensagem de erro)
        throw error;
    }

    // Confirma que o navegador guardou mesmo o que foi pedido: sucesso "silencioso" não é aceito.
    if (localStorage.getItem(PROJECTS_KEY) !== json) {
        throw new Error("O navegador não confirmou a gravação da biblioteca.");
    }
}

// ----- Migração localStorage -> IndexedDB -----
// Passos: (1) lê os dados antigos sem alterá-los; (2) marca "migração em andamento";
// (3) copia projeto por projeto (cada um numa transação, repetível se for interrompida);
// (4) LÊ TUDO DE VOLTA do IndexedDB e compara com os dados antigos; (5) só então marca "concluída".
// Os dados antigos em localStorage NÃO são apagados: ficam como cópia de recuperação.

function idbSetMeta(value) {
    return idbRun(["meta"], "readwrite", function(metaStore) {
        return idbRequest(metaStore.put(value));
    });
}

async function idbMigrateFromLocalStorage() {
    const meta = await idbRun(["meta"], "readonly", function(metaStore) {
        return idbRequest(metaStore.get("migration"));
    });
    if (meta && meta.status === "done") return { skipped: true, count: meta.count || 0 };

    const rawLibrary = localStorage.getItem(PROJECTS_KEY);
    const rawSlot = localStorage.getItem(LEGACY_SLOT_KEY);

    if (!rawLibrary && !rawSlot) {
        await idbSetMeta({ key: "migration", status: "done", count: 0, finishedAt: new Date().toISOString() });
        return { skipped: false, count: 0 };
    }

    let parsed = [];
    if (rawLibrary) {
        try {
            parsed = JSON.parse(rawLibrary);
        } catch (error) {
            parsed = null;
        }
        if (!Array.isArray(parsed)) {
            const failure = new Error("A biblioteca antiga está ilegível e não pôde ser migrada.");
            failure.migration = true;
            throw failure;
        }
    }

    const projects = normalizeLegacyProjects(parsed).projects;

    // Slot único das versões mais antigas: vira um projeto (com ID fixo, para a migração poder ser repetida).
    let pointerId = null;
    if (rawSlot) {
        try {
            const slotState = JSON.parse(rawSlot);
            if (slotState && typeof slotState === "object") {
                const serialized = JSON.stringify(slotState);
                let match = projects.find(function(project) { return JSON.stringify(project.state) === serialized; });
                if (!match) {
                    match = { id: "recuperado-slot-antigo", name: "Projeto recuperado", updatedAt: new Date().toLocaleString("pt-BR"), state: slotState };
                    projects.unshift(match);
                }
                pointerId = match.id;
            }
        } catch (error) { /* slot ilegível: ignorado, continua guardado */ }
    }

    await idbSetMeta({ key: "migration", status: "running", total: projects.length, startedAt: new Date().toISOString() });

    const sources = [];
    for (let index = 0; index < projects.length; index++) {
        const project = projects[index];
        const original = JSON.stringify(project.state);
        const record = {
            id: project.id,
            name: project.name,
            updatedAt: project.updatedAt,
            seq: projects.length - index,
            state: tokenizeState(cloneJSON(project.state))
        };
        sources.push({ id: project.id, original: original });

        const existing = await idbRun(["projects"], "readonly", function(projectStore) {
            return idbRequest(projectStore.get(record.id));
        });
        if (!existing) await idbWriteProject(record);
        else collectImageKeys(existing.state).forEach(function(key) { Store.persisted.add(key); });
    }

    // Verificação independente: lê do banco, reconstrói as imagens a partir do banco e compara.
    let imageCount = 0;
    for (let index = 0; index < sources.length; index++) {
        const source = sources[index];
        const stored = await idbRun(["projects"], "readonly", function(projectStore) {
            return idbRequest(projectStore.get(source.id));
        });
        if (!stored) throw new Error("Verificação da migração falhou: projeto ausente (" + source.id + ").");

        const keys = collectImageKeys(stored.state);
        imageCount += keys.length;
        const images = await idbRun(["images"], "readonly", async function(imageStore) {
            const found = {};
            for (let i = 0; i < keys.length; i++) {
                const image = await idbRequest(imageStore.get(keys[i]));
                found[keys[i]] = image ? image.data : undefined;
            }
            return found;
        });

        const rebuilt = cloneJSON(stored.state);
        rebuilt.shapes = (rebuilt.shapes || []).map(function(shape) {
            if (typeof shape.src === "string" && shape.src.indexOf(IMAGE_REF_PREFIX) === 0) {
                const data = images[shape.src.slice(IMAGE_REF_PREFIX.length)];
                if (typeof data !== "string") throw new Error("Verificação da migração falhou: imagem ausente em " + source.id + ".");
                shape.src = data;
            }
            return shape;
        });

        if (JSON.stringify(rebuilt) !== source.original) {
            throw new Error("Verificação da migração falhou: dados diferentes em " + source.id + ".");
        }
    }

    await idbSetMeta({
        key: "migration",
        status: "done",
        count: projects.length,
        images: imageCount,
        finishedAt: new Date().toISOString()
    });

    if (pointerId) {
        try { localStorage.setItem(CURRENT_PROJECT_KEY, pointerId); } catch (error) { /* só o lembrete */ }
    }

    return { skipped: false, count: projects.length, images: imageCount };
}

// ----- Interface única usada pelo editor -----

Store.init = async function() {
    try {
        Store.db = await idbOpen();
    } catch (error) {
        console.error("IndexedDB indisponível, usando localStorage:", error);
        Store.backend = "local";
        Store.notice = "O armazenamento avançado do navegador não está disponível; os projetos continuam sendo salvos, mas com espaço menor.";
        migrateLegacySlot();
        Store.cache = localReadProjects();
        return;
    }

    try {
        await idbMigrateFromLocalStorage();
        Store.backend = "idb";
        Store.cache = await idbReadAll();
    } catch (error) {
        console.error("Migração para IndexedDB não concluída; usando localStorage:", error);
        try { Store.db.close(); } catch (closeError) { /* nada a fechar */ }
        Store.db = null;
        Store.backend = "local";
        Store.notice = "Não foi possível mover seus projetos para o novo armazenamento (" + (error && error.message ? error.message : "erro desconhecido") +
            "). Eles continuam intactos e o Studio Design segue usando o armazenamento anterior. A migração será tentada de novo na próxima abertura.";
        // Aqui NÃO se mexe nos dados antigos (nem no slot único): a próxima tentativa de migração precisa deles exatamente como estão.
        Store.cache = localReadProjects();
        return;
    }

    try {
        if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); // pede para o navegador não apagar os dados
    } catch (error) { /* opcional */ }
};

Store.reload = async function() {
    if (Store.backend === "idb") Store.cache = await idbReadAll();
    else Store.cache = localReadProjects();
    return Store.cache;
};

Store.list = function() {
    return Store.cache.slice();
};

// Salva (cria ou atualiza). Só atualiza a memória depois de a gravação ser confirmada.
// keepPosition: renomear não muda a posição na lista; salvar leva o projeto ao topo.
Store.save = async function(project, options) {
    const keepPosition = Boolean(options && options.keepPosition);
    const previous = Store.cache.find(function(item) { return item.id === project.id; });

    if (Store.backend === "idb") {
        const maxSeq = Store.cache.reduce(function(max, item) { return Math.max(max, item.seq || 0); }, 0);
        const seq = keepPosition && previous ? previous.seq : maxSeq + 1;
        const record = { id: project.id, name: project.name, updatedAt: project.updatedAt, seq: seq, state: project.state, thumb: project.thumb || "" };
        await idbWriteProject(record);

        const saved = Object.assign({}, record);
        const others = Store.cache.filter(function(item) { return item.id !== record.id; });
        Store.cache = others.concat([saved]).sort(function(a, b) { return (b.seq || 0) - (a.seq || 0); });
        return saved;
    }

    if (!isLibraryReadable()) throw new Error("A biblioteca guardada no navegador está ilegível; nada foi gravado para não sobrescrevê-la.");
    const list = localReadProjects();
    const index = list.findIndex(function(item) { return item.id === project.id; });
    let next;
    if (keepPosition && index !== -1) {
        next = list.slice();
        next[index] = project;
    } else {
        next = list.filter(function(item) { return item.id !== project.id; });
        next.unshift(project);
    }
    localWriteProjects(next);
    Store.cache = next;
    return project;
};

Store.remove = async function(id) {
    if (Store.backend === "idb") {
        await idbDeleteProject(id);
        Store.cache = Store.cache.filter(function(item) { return item.id !== id; });
        return;
    }

    if (!isLibraryReadable()) throw new Error("A biblioteca guardada no navegador está ilegível; nada foi alterado para não sobrescrevê-la.");
    const next = localReadProjects().filter(function(item) { return item.id !== id; });
    localWriteProjects(next);
    Store.cache = next;
};

// Garante que as imagens de um projeto estão na memória antes de abri-lo.
Store.prepareToOpen = async function(project) {
    if (Store.backend === "idb") await idbLoadImagesFor(project.state);
    expandState(cloneJSON(project.state)); // falha aqui (e não no meio da abertura) se faltar alguma imagem
};

function getSavedProjects() {
    return Store.list();
}

// ----- Espaço de armazenamento -----

function formatStorageSize(chars) {
    // 1 caractere ≈ 1 byte nos dados do projeto (texto JSON / imagens em base64)
    if (chars < 102400) return Math.max(1, Math.round(chars / 1024)) + " KB"; // evita "0 MB" para valores pequenos
    return (chars / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " MB";
}

function getStorageUsedChars() {
    let total = 0;
    for (let index = 0; index < localStorage.length; index++) {
        const key = localStorage.key(index);
        total += key.length + (localStorage.getItem(key) || "").length;
    }
    return total;
}

// Cabe mais "extraChars" no armazenamento? Testa de verdade com uma chave temporária
// (a cota varia entre navegadores, então não dá para confiar em um número fixo).
function canStoreExtra(extraChars) {
    if (extraChars <= 0) return true;
    const probeKey = "studioDesignStorageProbe";
    try {
        localStorage.setItem(probeKey, "x".repeat(extraChars));
        return true;
    } catch (error) {
        return false;
    } finally {
        try { localStorage.removeItem(probeKey); } catch (error) { /* nada a limpar */ }
    }
}

// Mostra por que uma gravação na biblioteca falhou, com números e sem prometer o que não pode garantir.
async function showStorageError(error, actionLabel) {
    console.error("Falha ao " + actionLabel + " na biblioteca:", error);

    const quota = Boolean(error) && (error.name === "QuotaExceededError" || error.name === "NS_ERROR_DOM_QUOTA_REACHED");
    let message;

    if (quota) {
        let detail = "";
        if (Store.backend === "idb") {
            try {
                const estimate = await navigator.storage.estimate();
                detail = " (em uso: " + formatStorageSize(estimate.usage) + " de " + formatStorageSize(estimate.quota) + ")";
            } catch (estimateError) { /* sem estimativa disponível */ }
        } else {
            let used = 0;
            try { used = (localStorage.getItem(PROJECTS_KEY) || "").length; } catch (readError) { /* sem leitura */ }
            detail = error.neededChars
                ? " (a biblioteca passaria de " + formatStorageSize(used) + " para " + formatStorageSize(error.neededChars) + ")"
                : "";
        }
        message = "O navegador não tem espaço livre para guardar essa alteração" + detail + ". " +
            "Os projetos já salvos não foram alterados e o trabalho aberto no editor continua como estava. " +
            "Para liberar espaço, exclua projetos que não usa mais ou use imagens menores, e tente de novo.";
    } else {
        message = "Ocorreu um erro ao gravar no navegador (" + (error && error.message ? error.message : "erro desconhecido") + "). " +
            "O trabalho aberto no editor continua como estava. Confira a biblioteca antes de continuar.";
    }

    await studioAlert({
        title: quota ? "Sem espaço para " + actionLabel : "Não foi possível " + actionLabel,
        message: message
    });
}

// Antes de adicionar/trocar uma imagem: ela caberá quando o projeto for salvo?
// Se não couber, avisa AGORA (e não só ao salvar). Devolve true para seguir, false se o usuário desistiu.
async function confirmImageFitsStorage(imageSource, replacedSource) {
    try {
        let fits = true;
        let usedLabel = "";

        if (Store.backend === "idb") {
            // IndexedDB: compara com o espaço livre estimado pelo navegador (imagens iguais já guardadas não ocupam de novo).
            if (!(navigator.storage && navigator.storage.estimate)) return true;
            const estimate = await navigator.storage.estimate();
            const free = estimate.quota - estimate.usage;
            const alreadyStored = Store.persisted.has(registerImageSource(imageSource));
            fits = alreadyStored || free > imageSource.length * 1.3 + 262144;
            usedLabel = formatStorageSize(estimate.usage);
        } else {
            const existing = currentProjectId
                ? getSavedProjects().find(function(item) { return item.id === currentProjectId; })
                : null;
            const imageDelta = imageSource.length - (replacedSource ? replacedSource.length : 0);
            // Espaço extra que a biblioteca precisará ao salvar: projeto atual (já com a imagem)
            // menos o que esse mesmo projeto já ocupa salvo; projeto novo soma ~300 de id/nome/data.
            const storedStateLength = existing ? JSON.stringify(expandState(cloneJSON(existing.state))).length : 0;
            const newEntryOverhead = existing ? 0 : 300;
            const needed = JSON.stringify(getProjectState()).length + imageDelta + newEntryOverhead - storedStateLength;
            fits = canStoreExtra(needed);
            usedLabel = formatStorageSize(getStorageUsedChars());
        }

        if (fits) return true;

        return await studioConfirm({
            title: "Esta imagem pode não caber ao salvar",
            message: "Esta imagem ocupa cerca de " + formatStorageSize(imageSource.length) + " e o armazenamento do navegador " +
                "não tem espaço livre suficiente para guardar este projeto com ela (hoje há " +
                usedLabel + " em uso). Você pode adicioná-la e editar normalmente, mas o projeto " +
                "não poderá ser salvo até você liberar espaço: exclua projetos que não usa mais ou escolha uma imagem menor.",
            confirmText: "Adicionar mesmo assim",
            cancelText: "Cancelar"
        });
    } catch (error) {
        console.error("Não foi possível verificar o espaço disponível:", error);
        return true; // se a verificação falhar, nunca bloqueia o usuário
    }
}

// A biblioteca pode ser lida? (false = JSON quebrado: nada deve ser gravado por cima)
function isLibraryReadable() {
    try {
        const raw = localStorage.getItem(PROJECTS_KEY);
        if (!raw) return true;
        return Array.isArray(JSON.parse(raw));
    } catch (error) {
        return false;
    }
}

// Marca qual projeto da biblioteca está aberto (e lembra dele para a próxima visita).
function setCurrentProject(id) {
    currentProjectId = id || null;
    try {
        if (currentProjectId) localStorage.setItem(CURRENT_PROJECT_KEY, currentProjectId);
        else localStorage.removeItem(CURRENT_PROJECT_KEY);
    } catch (error) {
        /* sem espaço para o lembrete: o projeto em si não é afetado */
    }
    if (window.refreshProjectTitle) window.refreshProjectTitle();
}

// Alterações não salvas: o estado atual difere do último ponto limpo?
function markEditorClean(serializedState) {
    try {
        savedSnapshot = typeof serializedState === "string"
            ? serializedState
            : serializeState();
    } catch (error) {
        savedSnapshot = null; // na dúvida, considera "não salvo"
    }
    if (window.refreshProjectTitle) window.refreshProjectTitle();
}

function hasUnsavedChanges() {
    if (savedSnapshot === null) return true;
    try {
        return serializeState() !== savedSnapshot;
    } catch (error) {
        return true;
    }
}

// Reinicia o desfazer/refazer: o histórico pertence a um único projeto.
function resetHistory() {
    clearTimeout(historyTimer);
    history = [];
    historyIndex = -1;
    recordHistory();
}

// Versões antigas guardavam uma cópia extra do último projeto em "studioDesignProject".
// Aqui ela é aproveitada uma única vez: se já existe igual na biblioteca, só é vinculada;
// se não existe, vira o projeto "Projeto recuperado". O slot antigo só é apagado depois
// de tudo gravado com sucesso.
function migrateLegacySlot() {
    // Só usado no plano B (localStorage): com IndexedDB, o slot antigo é tratado pela migração.
    try {
        const raw = localStorage.getItem(LEGACY_SLOT_KEY);
        if (!raw) return;
        if (!isLibraryReadable()) return; // nunca grava por cima de uma biblioteca ilegível

        const state = JSON.parse(raw);
        if (!state || typeof state !== "object") return;

        const projects = localReadProjects();
        const serialized = JSON.stringify(state);
        let match = projects.find(function(project) {
            return JSON.stringify(expandState(cloneJSON(project.state))) === serialized;
        });

        if (!match) {
            match = {
                id: generateProjectId(projects),
                name: "Projeto recuperado",
                updatedAt: new Date().toLocaleString("pt-BR"),
                state: tokenizeState(cloneJSON(state))
            };
            projects.unshift(match);
            localWriteProjects(projects);
        }

        localStorage.setItem(CURRENT_PROJECT_KEY, match.id);
        localStorage.removeItem(LEGACY_SLOT_KEY);
    } catch (error) {
        console.error("Não foi possível migrar o projeto antigo:", error);
    }
}

async function renderDashboardProjects(containerId, limit) {
    const container = document.getElementById(containerId);
    if (!container) return;
    if (!Store.ready) return; // a inicialização do armazenamento redesenha a lista quando terminar

    try { await Store.reload(); } catch (error) { console.error("Não foi possível reler a biblioteca:", error); }

    const projects = getSavedProjects();
    let visible = projects.slice();
    const isLibrary = containerId === "allProjects";

    if (isLibrary) {
        const searchInput = document.getElementById("projectsSearch");
        const sortInput = document.getElementById("projectsSort");
        const term = searchInput ? searchInput.value.trim().toLocaleLowerCase("pt-BR") : "";
        if (term) visible = visible.filter(function(project) {
            return String(project.name || "").toLocaleLowerCase("pt-BR").includes(term);
        });
        const sortMode = sortInput ? sortInput.value : "recent";
        if (sortMode === "name") {
            visible.sort(function(a, b) { return a.name.localeCompare(b.name, "pt-BR"); });
        } else if (sortMode === "oldest") {
            visible.reverse();
        }
    } else if (typeof limit === "number") {
        visible = visible.slice(0, limit);
    }

    container.innerHTML = "";

    const count = document.getElementById("projectCount");
    if (count) {
        const totalLabel = projects.length + (projects.length === 1 ? " projeto" : " projetos");
        count.textContent = isLibrary && visible.length !== projects.length
            ? visible.length + " de " + totalLabel
            : totalLabel;
    }

    if (!visible.length) {
        if (isLibrary && projects.length) {
            container.innerHTML = '<div class="empty-projects">Nenhum projeto encontrado.<br>Tente buscar por outro nome.</div>';
        } else {
            container.innerHTML = '<div class="empty-projects">Você ainda não tem projetos salvos.<br>Crie seu primeiro projeto para ele aparecer aqui.</div>';
        }
        return;
    }

    visible.forEach(function(project) {
        const card = document.createElement("article");
        card.className = "project-card";
        card.dataset.projectId = project.id;

        const preview = document.createElement("div");
        preview.className = "project-preview";
        preview.style.backgroundColor = project.state.backgroundColor || "#ffffff";
        if (project.thumb) {
            // Miniatura real do projeto (gerada ao salvar).
            const thumbImage = document.createElement("img");
            thumbImage.src = project.thumb;
            thumbImage.alt = "Miniatura de " + project.name;
            preview.appendChild(thumbImage);
        } else {
            // Projetos salvos antes das miniaturas: mostra o nome da marca até serem salvos de novo.
            const title = document.createElement("strong");
            title.textContent = project.state.logoHidden ? (project.name || "Projeto") : (project.state.logoText || project.state.name || "Sua marca");
            title.style.color = project.state.color || "#6633ff";
            title.style.fontFamily = project.state.font || "Arial";
            preview.appendChild(title);
        }

        const info = document.createElement("div");
        info.className = "project-info";
        const name = document.createElement("strong");
        name.textContent = project.name;
        const date = document.createElement("span");
        date.textContent = project.updatedAt || "Projeto salvo";
        info.append(name, date);

        const actions = document.createElement("div");
        actions.className = "project-card-actions";

        const open = document.createElement("button");
        open.textContent = "Abrir projeto";
        open.addEventListener("click", async function() {
            // Há trabalho no editor que ainda não foi salvo? Pergunta antes de descartá-lo.
            if (hasUnsavedChanges()) {
                const current = currentProjectId
                    ? getSavedProjects().find(function(item) { return item.id === currentProjectId; })
                    : null;
                const currentLabel = current
                    ? 'O projeto "' + current.name + '"'
                    : "O projeto em edição (ainda não salvo)";

                const discard = await studioConfirm({
                    title: "Alterações não salvas",
                    message: currentLabel + ' tem alterações que não foram salvas. Se abrir "' + project.name +
                        '" agora, essas alterações serão perdidas.',
                    confirmText: "Descartar e abrir",
                    cancelText: "Cancelar",
                    danger: true
                });
                if (!discard) return; // cancelou: o editor continua exatamente como estava
            }

            try {
                await Store.prepareToOpen(project); // imagens carregadas e conferidas ANTES de mexer no editor
                restoreState(JSON.stringify(project.state));
                setCurrentProject(project.id);
                resetHistory(); // o histórico pertence ao projeto: este começa do zero
                markEditorClean();
                openStudioEditor();
                showNotification("Projeto carregado!");
            } catch (error) {
                showNotification("Não foi possível abrir esse projeto.");
            }
        });

        const rename = document.createElement("button");
        rename.textContent = "Renomear";
        rename.addEventListener("click", async function() {
            const nextName = await studioPrompt({
                title: "Renomear projeto",
                message: "Digite o novo nome do projeto.",
                input: { label: "NOME DO PROJETO", value: project.name },
                confirmText: "Renomear"
            });
            if (nextName === null) return; // cancelou: nada muda e nenhuma mensagem de sucesso
            const normalizedName = nextName;
            try {
                const current = getSavedProjects().find(function(item) { return item.id === project.id; });
                if (!current) throw new Error("O projeto não foi encontrado na biblioteca.");
                await Store.save(Object.assign({}, current, {
                    name: normalizedName,
                    updatedAt: new Date().toLocaleString("pt-BR")
                }), { keepPosition: true });
            } catch (error) {
                await showStorageError(error, "renomear");
                return; // sem mensagem de sucesso
            }
            renderDashboardProjects("homeProjects", 10);
            renderDashboardProjects("allProjects");
            showNotification("Projeto renomeado!");
        });

        const remove = document.createElement("button");
        remove.textContent = "Excluir";
        remove.addEventListener("click", async function() {
            const confirmed = await studioConfirm({
                title: "Excluir projeto",
                message: 'Excluir o projeto "' + project.name + '"? Esta ação não pode ser desfeita.',
                confirmText: "Excluir",
                danger: true
            });
            if (!confirmed) return;
            try {
                await Store.remove(project.id);
            } catch (error) {
                await showStorageError(error, "excluir");
                return; // sem mensagem de sucesso
            }

            // Se o projeto excluído estava aberto no editor, o conteúdo do editor passa a ser "não salvo".
            if (currentProjectId === project.id) {
                setCurrentProject(null);
                savedSnapshot = null; // a única cópia do conteúdo agora é a do editor: conta como "não salvo"
            } else if (localStorage.getItem(CURRENT_PROJECT_KEY) === project.id) localStorage.removeItem(CURRENT_PROJECT_KEY);

            renderDashboardProjects("homeProjects", 10);
            renderDashboardProjects("allProjects");
            showNotification("Projeto excluído.");
        });

        if (containerId === "allProjects") actions.append(open, rename, remove);
        else actions.append(open, remove);
        card.append(preview, info, actions);
        container.appendChild(card);
    });
}

async function createNewStudioProject() {
    const confirmed = await studioConfirm({
        title: "Criar novo projeto",
        message: "Criar um novo projeto? Salve o trabalho atual antes de continuar.",
        confirmText: "Criar projeto"
    });
    if (!confirmed) return false;

    if (window.StudioSafety) window.StudioSafety.capture(); // guarda o que está na tela antes de limpar
    setCurrentProject(null); // projeto novo: sem vínculo com a biblioteca (e sem reabrir o anterior ao recarregar)
    resetPagesAndFolders();

    logoName.value = "";
    logoPreview.textContent = "Sua marca";
    logoPreview.style.display = "";
    ["position", "top", "left", "right", "margin"].forEach(function(property) { logoPreview.style[property] = ""; });
    logoPreview.style.color = "#6633ff";
    logoPreview.style.fontSize = "48px";
    logoPreview.style.fontFamily = "Arial";
    logoPreview.style.textAlign = "center";
    logoPreview.style.fontWeight = "400";
    logoPreview.style.fontStyle = "normal";
    logoPreview.style.letterSpacing = "0px";
    canvasBackground.value = "#ffffff";
    transparentBackground.checked = false;
    artboardPreset.value = "landscape";
    customArtboard.hidden = true;
    setArtboardSize(1200, 800, false);
    renderRulers();
    applyBackground();

    canvas.querySelectorAll(".shape").forEach(function(shape) {
        shape.remove();
    });

    selectShape(null);
    normalizeLayers();
    resetHistory();
    markEditorClean(); // prancheta nova e vazia: nada a perder
    openStudioEditor();
    showNotification("Novo projeto criado!");
    return true;
}

document.querySelectorAll("[data-create-preset]").forEach(function(button) {
    button.addEventListener("click", async function() {
        const created = await createNewStudioProject();
        if (!created) return;
        artboardPreset.value = button.dataset.createPreset;
        artboardPreset.dispatchEvent(new Event("change", { bubbles: true }));
        renderRulers();
        markEditorClean(); // o formato escolhido não conta como alteração do usuário
    });
});

document.querySelectorAll(".dashboard-nav").forEach(function(button) {
    button.addEventListener("click", function() {
        const page = button.dataset.page;
        if (page === "editor") {
            openStudioEditor();
        } else {
            showDashboardPage(page);
        }
    });
});

document.querySelectorAll('[data-page="projects"]').forEach(function(button) {
    button.addEventListener("click", function() {
        showDashboardPage("projects");
    });
});

document.getElementById("homeCreateButton").addEventListener("click", createNewStudioProject);
document.getElementById("projectsCreateButton").addEventListener("click", createNewStudioProject);
document.getElementById("openEditorButton").addEventListener("click", openStudioEditor);
document.getElementById("aboutCreateButton").addEventListener("click", openStudioEditor);

document.querySelectorAll('.home-top-links a:not([data-open-projects]):not([data-open-models]), .about-text-link').forEach(function(link) {
    link.addEventListener("click", function(event) {
        const target = document.querySelector(link.getAttribute("href"));
        if (!target) return;
        event.preventDefault();
        if (homePage.hidden) showDashboardPage("home");
        window.setTimeout(function() {
            target.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 40);
    });
});

document.querySelectorAll("[data-open-projects]").forEach(function(link) {
    link.addEventListener("click", function(event) {
        event.preventDefault();
        showDashboardPage("projects");
        window.scrollTo({ top: 0, behavior: "smooth" });
    });
});

// ==========================================
// BIBLIOTECA DE MODELOS — BUSCA, FILTROS E USO
// ==========================================
let activeModelCategory = "all";

function updateModelsGallery() {
    const searchInput = document.getElementById("modelsSearch");
    const cards = document.querySelectorAll("#modelsGrid .model-card");
    const empty = document.getElementById("modelsEmpty");
    const count = document.getElementById("modelsCount");
    const term = searchInput ? searchInput.value.trim().toLocaleLowerCase("pt-BR") : "";
    let visible = 0;

    cards.forEach(function(card) {
        const categoryMatch = activeModelCategory === "all" || card.dataset.category === activeModelCategory;
        const searchable = ((card.dataset.search || "") + " " + card.textContent).toLocaleLowerCase("pt-BR");
        const searchMatch = searchable.includes(term);
        card.hidden = !(categoryMatch && searchMatch);
        if (!card.hidden) visible++;
    });

    if (count) count.textContent = visible + (visible === 1 ? " modelo" : " modelos");
    if (empty) empty.hidden = visible !== 0;
}

const modelsSearchInput = document.getElementById("modelsSearch");
if (modelsSearchInput) modelsSearchInput.addEventListener("input", updateModelsGallery);

document.querySelectorAll("[data-model-filter]").forEach(function(button) {
    button.addEventListener("click", function() {
        activeModelCategory = button.dataset.modelFilter || "all";
        document.querySelectorAll("[data-model-filter]").forEach(function(filter) {
            filter.classList.toggle("active", filter === button);
        });
        updateModelsGallery();
    });
});

// (Etapa 28) Removido código morto dos modelos antigos que baixavam fotos externas; os modelos agora são vetoriais (ver studioTemplates27).


const projectsSearch = document.getElementById("projectsSearch");
const projectsSort = document.getElementById("projectsSort");
if (projectsSearch) {
    projectsSearch.addEventListener("input", function() {
        renderDashboardProjects("allProjects");
    });
}
if (projectsSort) {
    projectsSort.addEventListener("change", function() {
        renderDashboardProjects("allProjects");
    });
}
document.getElementById("backHomeButton").addEventListener("click", function() {
    showDashboardPage("home");
});

// ==========================================
// BIBLIOTECA DE PROJETOS — SALVAR (único ouvinte do botão Salvar)
// ==========================================
// - Projeto novo: pede um nome e cria um projeto com ID único (nomes iguais não se misturam).
// - Projeto já salvo/aberto: atualiza esse mesmo projeto (pelo ID), sem perguntar de novo.
// - Cancelar o nome não salva nada e não mostra mensagem de sucesso.
let saveInProgress = false;

function readBlobAsDataURL(blob) {
    return new Promise(function(resolve, reject) {
        const reader = new FileReader();
        reader.onload = function() { resolve(reader.result); };
        reader.onerror = function() { reject(reader.error || new Error("Falha ao ler a imagem.")); };
        reader.readAsDataURL(blob);
    });
}

// Fotos de modelos vêm de um link da internet. Ao salvar, tenta guardá-las DENTRO do projeto
// (assim ele abre e exporta sem internet). Se alguma não puder ser baixada, o projeto é salvo mesmo assim.
async function localizeExternalImages() {
    const targets = getOrderedShapes().filter(function(shape) {
        return shape.dataset.type === "image" && /^https?:\/\//i.test(shape.dataset.src || "");
    });
    let converted = 0;
    let failed = 0;

    for (const shape of targets) {
        const timer = new AbortController();
        const timeout = setTimeout(function() { timer.abort(); }, 10000);
        try {
            const response = await fetch(shape.dataset.src, { signal: timer.signal });
            if (!response.ok) throw new Error("HTTP " + response.status);
            const blob = await response.blob();
            if (!/^image\//.test(blob.type) || blob.size > 4 * 1024 * 1024) throw new Error("Imagem inválida ou grande demais.");
            const dataURL = await readBlobAsDataURL(blob);
            shape.dataset.src = dataURL;
            const img = shape.querySelector("img");
            if (img) img.src = dataURL;
            converted++;
        } catch (error) {
            failed++;
        } finally {
            clearTimeout(timeout);
        }
    }

    return { converted: converted, failed: failed };
}

// Miniatura real do projeto (JPEG pequeno), desenhada a partir do mesmo SVG da exportação.
async function makeProjectThumbnail() {
    let url = null;
    try {
        const width = parseInt(canvas.dataset.artboardWidth || canvas.clientWidth);
        const height = parseInt(canvas.dataset.artboardHeight || canvas.clientHeight);
        if (!width || !height) return "";

        const blob = new Blob([createSVG()], { type: "image/svg+xml;charset=utf-8" });
        url = URL.createObjectURL(blob);
        const image = new Image();
        const loaded = await new Promise(function(resolve) {
            image.onload = function() { resolve(true); };
            image.onerror = function() { resolve(false); };
            setTimeout(function() { resolve(false); }, 4000);
            image.src = url;
        });
        if (!loaded) return "";

        const scale = Math.min(320 / width, 240 / height);
        const thumb = document.createElement("canvas");
        thumb.width = Math.max(1, Math.round(width * scale));
        thumb.height = Math.max(1, Math.round(height * scale));
        const context = thumb.getContext("2d");
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, thumb.width, thumb.height);
        context.drawImage(image, 0, 0, thumb.width, thumb.height);
        return thumb.toDataURL("image/jpeg", 0.75);
    } catch (error) {
        return ""; // miniatura é opcional: nunca impede de salvar
    } finally {
        if (url) URL.revokeObjectURL(url);
    }
}

async function saveCurrentProject() {
    if (saveInProgress) return; // clique duplo: uma gravação de cada vez
    saveInProgress = true;

    try {
        await storageReadyPromise;

        // Registra no histórico uma edição que ainda estava aguardando o atraso de 250 ms.
        clearTimeout(historyTimer);
        recordHistory();

        try {
            try { await Store.reload(); } catch (reloadError) { console.error("Não foi possível reler a biblioteca:", reloadError); }

            const localized = await localizeExternalImages();
            const state = tokenizeState(getProjectState());
            const thumb = await makeProjectThumbnail();
            const projects = getSavedProjects();
            const existing = currentProjectId
                ? projects.find(function(project) { return project.id === currentProjectId; })
                : null;
            const now = new Date().toLocaleString("pt-BR");
            let project;

            // O nome aparece em todo salvamento, já preenchido: dá para trocar (ou só confirmar com Enter).
            const suggested = existing ? existing.name : (state.name ? state.name + " — Projeto" : "Meu projeto");
            const projectName = await studioPrompt({
                title: "Salvar projeto",
                message: existing ? "Confirme ou altere o nome do projeto." : "Qual nome deseja dar a este projeto?",
                input: { label: "NOME DO PROJETO", value: suggested },
                confirmText: "Salvar"
            });

            if (projectName === null) return; // cancelou: nada foi salvo

            if (existing) {
                project = Object.assign({}, existing, { name: projectName, updatedAt: now, state: state, thumb: thumb });
            } else {
                project = {
                    id: generateProjectId(projects),
                    name: projectName,
                    updatedAt: now,
                    state: state,
                    thumb: thumb
                };
            }

            // Só depois de o navegador confirmar a gravação (e ela ser relida e conferida) o projeto conta como salvo.
            await Store.save(project);
            setCurrentProject(project.id);
            markEditorClean(JSON.stringify(state));
            renderDashboardProjects("homeProjects", 10);
            renderDashboardProjects("allProjects");
            if (localized.failed) {
                showNotification("Projeto salvo, mas " + localized.failed + " foto(s) de modelo ainda dependem da internet (não deu para baixá-las agora).", 7000);
            } else {
                showNotification(existing ? "Projeto salvo!" : "Projeto adicionado à biblioteca!");
            }
        } catch (error) {
            await showStorageError(error, "salvar");
        }
    } finally {
        saveInProgress = false;
    }
}

saveButton.addEventListener("click", saveCurrentProject);

showDashboardPage("home");


// ==========================================
// BARRA DE FERRAMENTAS E MENUS AGRUPADOS
// ==========================================
const railShapesButton = document.getElementById("railShapesButton");
const railShapesFlyout = document.getElementById("railShapesFlyout");
const railToolButtons = document.querySelectorAll("[data-editor-tool]");

// A ferramenta em uso fica guardada aqui; o destaque visual é derivado dela.
var currentRailTool = "select";

// Um único botão destacado: o do painel aberto (Formas/Biblioteca) ou, sem painel, o da ferramenta em uso.
function syncRailHighlight() {
    const library = document.getElementById("libraryFlyout");
    const panel = library && !library.hidden ? "railLibraryButton" : (!railShapesFlyout.hidden ? "railShapesButton" : "");
    document.querySelectorAll(".tool-rail-button").forEach(function(button) {
        button.classList.toggle("active", panel ? button.id === panel : button.dataset.editorTool === currentRailTool);
    });
}

function setActiveRailTool(tool) {
    currentRailTool = tool;
    syncRailHighlight();
}

["railShapesFlyout", "libraryFlyout"].forEach(function(id) {
    const flyout = document.getElementById(id);
    if (flyout) new MutationObserver(syncRailHighlight).observe(flyout, { attributes: true, attributeFilter: ["hidden"] });
});

railToolButtons.forEach(function(button) {
    button.addEventListener("click", function() {
        const tool = button.dataset.editorTool;
        if (tool === "text") { addTextButton.click(); setActiveRailTool(tool); }
        if (tool === "image") { addImageButton.click(); setActiveRailTool(tool); }
        if (tool === "select") { setActiveRailTool(tool); railShapesFlyout.hidden = true; canvas.style.cursor = "default"; canvasViewport.style.cursor = "default"; }
        if (tool === "hand") { setActiveRailTool(tool); railShapesFlyout.hidden = true; canvas.style.cursor = "grab"; canvasViewport.style.cursor = "grab"; }
        if (tool === "zoom-in" || tool === "zoom-out") {
            const step = tool === "zoom-in" ? 10 : -10;
            zoomRange.value = String(Math.max(Number(zoomRange.min), Math.min(Number(zoomRange.max), Number(zoomRange.value) + step)));
            zoomRange.dispatchEvent(new Event("input", { bubbles: true }));
            renderRulers();
        }
    });
});

function useSelectTool() {
    const select = document.querySelector('[data-editor-tool="select"]');
    if (select) select.click();
}

railShapesButton.addEventListener("click", function(event) {
    event.stopPropagation();
    railShapesFlyout.hidden = !railShapesFlyout.hidden;
    syncRailHighlight();
});

railShapesFlyout.querySelectorAll("[data-rail-shape]").forEach(function(button) {
    button.addEventListener("click", function() {
        const shapeType = button.dataset.railShape;
        const originalButton = document.querySelector('[data-shape="' + shapeType + '"]');
        useSelectTool(); // sai de lápis, borracha, laço etc. antes de mexer na forma nova
        if (originalButton) originalButton.click();
        railShapesFlyout.hidden = true;
    });
});

document.addEventListener("click", function(event) {
    if (!railShapesFlyout.contains(event.target) && event.target !== railShapesButton) railShapesFlyout.hidden = true;
});

// ==========================================
// RÉGUAS EM PIXELS E GUIAS ARRASTÁVEIS
// ==========================================
const rulerShell = document.getElementById("rulerShell");
const rulerTop = document.getElementById("rulerTop");
const rulerLeft = document.getElementById("rulerLeft");
const canvasViewport = document.getElementById("canvasViewport");
const toggleRulersButton = document.getElementById("toggleRulers");
const clearGuidesButton = document.getElementById("clearGuides");
const guideLayer = document.createElement("div");
guideLayer.className = "editor-guide-layer";
canvas.appendChild(guideLayer);
let guideDrag = null;

function renderOneRuler(element, axis, length, scale, offset = 0, viewportLength = 0) {
    element.innerHTML = "";
    const displayedLength = Math.max(0, length * scale);
    element.style.width = "100%";
    element.style.height = "100%";

    const content = document.createElement("div");
    content.className = "ruler-content";
    content.style.width = axis === "x" ? Math.max(viewportLength, displayedLength + offset) + "px" : "26px";
    content.style.height = axis === "y" ? Math.max(viewportLength, displayedLength) + "px" : "24px";
    element.appendChild(content);

    const step = 50;
    for (let value = 0; value <= length; value += step) {
        const position = value * scale + (axis === "x" ? offset : 0);
        const tick = document.createElement("span");
        tick.className = "ruler-tick" + (value % 100 === 0 ? " major" : "");
        if (axis === "x") tick.style.left = position + "px";
        else tick.style.top = position + "px";
        content.appendChild(tick);
        if (value % 100 === 0) {
            const label = document.createElement("span");
            label.className = "ruler-label";
            label.textContent = String(value);
            if (axis === "x") label.style.left = position + "px";
            else label.style.top = position + "px";
            content.appendChild(label);
        }
    }
}

function renderRulers() {
    if (!rulerTop || !rulerLeft) return;
    const width = Number(canvas.dataset.artboardWidth || canvas.clientWidth);
    const height = Number(canvas.dataset.artboardHeight || canvas.clientHeight);
    const scale = Number(zoomRange.value) / 100;
    const displayedWidth = width * scale;
    const centeredOffset = Math.max(0, (canvasViewport.clientWidth - displayedWidth) / 2);
    renderOneRuler(rulerTop, "x", width, scale, centeredOffset, canvasViewport.clientWidth);
    renderOneRuler(rulerLeft, "y", height, scale, 0, canvasViewport.clientHeight);
}

function addGuide(axis, position) {
    const guide = document.createElement("div");
    guide.className = "editor-guide " + (axis === "x" ? "vertical" : "horizontal");
    guide.dataset.axis = axis;
    guide.dataset.position = position;
    if (axis === "x") guide.style.left = position + "px";
    else guide.style.top = position + "px";
    guide.title = "Dê dois cliques para remover a guia";
    guide.addEventListener("pointerdown", function(event) {
        event.preventDefault();
        event.stopPropagation();
        guideDrag = {
            guide: guide,
            axis: guide.dataset.axis,
            pointerId: event.pointerId,
            moved: false
        };
        document.addEventListener("pointermove", moveGuideDrag);
        document.addEventListener("pointerup", endGuideDrag, { once: true });
    });
    guide.addEventListener("dblclick", function() { guide.remove(); });
    guideLayer.appendChild(guide);
    return guide;
}

function beginGuideDrag(event, axis) {
    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const scale = Number(zoomRange.value) / 100;
    const raw = axis === "x" ? (event.clientX - rect.left) / scale : (event.clientY - rect.top) / scale;
    const guide = addGuide(axis, Math.max(0, raw));
    guideDrag = { guide: guide, axis: axis, pointerId: event.pointerId, moved: false };
    document.addEventListener("pointermove", moveGuideDrag);
    document.addEventListener("pointerup", endGuideDrag, { once: true });
}

function moveGuideDrag(event) {
    if (!guideDrag) return;
    const rect = canvas.getBoundingClientRect();
    const scale = Number(zoomRange.value) / 100;
    const value = guideDrag.axis === "x" ? (event.clientX - rect.left) / scale : (event.clientY - rect.top) / scale;
    const limit = guideDrag.axis === "x" ? canvas.clientWidth : canvas.clientHeight;
    const position = Math.max(0, Math.min(limit, value));
    guideDrag.moved = true;
    guideDrag.guide.dataset.position = position;
    if (guideDrag.axis === "x") guideDrag.guide.style.left = position + "px";
    else guideDrag.guide.style.top = position + "px";
}

function endGuideDrag() {
    if (!guideDrag) return;
    const rect = canvas.getBoundingClientRect();
    const pointer = guideDrag.axis === "x" ? guideDrag.guide.getBoundingClientRect().left : guideDrag.guide.getBoundingClientRect().top;
    const edge = guideDrag.axis === "x" ? rect.left : rect.top;
    if (guideDrag.moved && Math.abs(pointer - edge) < 3) guideDrag.guide.remove();
    guideDrag = null;
    document.removeEventListener("pointermove", moveGuideDrag);
}

// A régua horizontal cria uma guia horizontal (eixo Y).
rulerTop.addEventListener("pointerdown", function(event) { beginGuideDrag(event, "y"); });
// A régua vertical cria uma guia vertical (eixo X).
rulerLeft.addEventListener("pointerdown", function(event) { beginGuideDrag(event, "x"); });

toggleRulersButton.addEventListener("click", function() {
    const hidden = rulerShell.classList.toggle("rulers-hidden");
    toggleRulersButton.setAttribute("aria-pressed", String(!hidden));
});

clearGuidesButton.addEventListener("click", function() {
    guideLayer.innerHTML = "";
    showNotification("Guias removidas!");
});

zoomRange.addEventListener("input", renderRulers);
artboardPreset.addEventListener("change", renderRulers);
applyArtboardSizeButton.addEventListener("click", renderRulers);
canvasViewport.addEventListener("scroll", function() {
    rulerTop.scrollLeft = canvasViewport.scrollLeft;
    rulerLeft.scrollTop = canvasViewport.scrollTop;
});
window.addEventListener("resize", renderRulers);
renderRulers();


// Navegação pela área de trabalho com a ferramenta Mão
let handPan = null;
canvasViewport.addEventListener("pointerdown", function(event) {
    if (currentRailTool !== "hand") return;
    if (event.button !== 0) return;
    handPan = { x: event.clientX, y: event.clientY, left: canvasViewport.scrollLeft, top: canvasViewport.scrollTop };
    canvasViewport.setPointerCapture(event.pointerId);
    canvasViewport.style.cursor = "grabbing";
    event.preventDefault();
});
canvasViewport.addEventListener("pointermove", function(event) {
    if (!handPan) return;
    canvasViewport.scrollLeft = handPan.left - (event.clientX - handPan.x);
    canvasViewport.scrollTop = handPan.top - (event.clientY - handPan.y);
});
function stopHandPan() {
    if (!handPan) return;
    handPan = null;
    canvasViewport.style.cursor = "grab";
}
canvasViewport.addEventListener("pointerup", stopHandPan);
canvasViewport.addEventListener("pointercancel", stopHandPan);


// Atalho "Modelos" no menu superior da página inicial.
document.querySelectorAll("[data-open-models]").forEach(function(link) {
    link.addEventListener("click", function(event) {
        event.preventDefault();
        showDashboardPage("models");
    });
});

// ==========================================
// EDIÇÃO VETORIAL (Etapa 5): caminhos com curvas de Bézier
// ==========================================
// Um elemento "path" guarda em data-path: { closed, nodes:[{ x, y, i, o, smooth }] }.
// x/y são proporções (0..1) da caixa do elemento; "i"/"o" são as alças de entrada/saída
// (deslocamentos, também em proporção da caixa) ou null. Redimensionar a caixa escala o desenho.

const SVG_NS = "http://www.w3.org/2000/svg";
// (vectorEdit, penState e vectorOverlay são declarados no topo do arquivo.)

function parsePath(shape) {
    try {
        const path = JSON.parse(shape.dataset.path || "{}");
        if (path && Array.isArray(path.nodes)) return path;
    } catch (error) { /* caminho inválido: tratado abaixo */ }
    return { closed: false, nodes: [] };
}

function pathToD(path, scaleX, scaleY, offsetX, offsetY) {
    const nodes = path.nodes;
    if (!nodes.length) return "";

    const round = function(value) { return Math.round(value * 1000000) / 1000000; };
    const X = function(value) { return round(offsetX + value * scaleX); };
    const Y = function(value) { return round(offsetY + value * scaleY); };

    function segment(a, b) {
        if (!a.o && !b.i) return "L" + X(b.x) + " " + Y(b.y);
        const c1x = a.x + (a.o ? a.o[0] : 0);
        const c1y = a.y + (a.o ? a.o[1] : 0);
        const c2x = b.x + (b.i ? b.i[0] : 0);
        const c2y = b.y + (b.i ? b.i[1] : 0);
        return "C" + X(c1x) + " " + Y(c1y) + " " + X(c2x) + " " + Y(c2y) + " " + X(b.x) + " " + Y(b.y);
    }

    let d = "M" + X(nodes[0].x) + " " + Y(nodes[0].y);
    for (let index = 1; index < nodes.length; index++) d += " " + segment(nodes[index - 1], nodes[index]);
    if (path.closed && nodes.length > 1) d += " " + segment(nodes[nodes.length - 1], nodes[0]) + " Z";
    // Contornos internos (furos) de caminhos compostos, preenchidos com a regra par-ímpar.
    if (Array.isArray(path.sub)) {
        path.sub.forEach(function(sub) { if (sub && Array.isArray(sub.nodes) && sub.nodes.length) d += " " + pathToD({ closed: sub.closed, nodes: sub.nodes }, scaleX, scaleY, offsetX, offsetY); });
    }
    return d;
}

function bezierPoint(p0, p1, p2, p3, t) {
    const u = 1 - t;
    return [
        u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
        u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]
    ];
}

// Pontos de cada segmento (reta ou curva amostrada), para medir limites e achar o ponto mais próximo.
function segmentControls(a, b) {
    return [
        [a.x, a.y],
        [a.x + (a.o ? a.o[0] : 0), a.y + (a.o ? a.o[1] : 0)],
        [b.x + (b.i ? b.i[0] : 0), b.y + (b.i ? b.i[1] : 0)],
        [b.x, b.y]
    ];
}

function pathSegments(path) {
    const list = [];
    for (let index = 1; index < path.nodes.length; index++) list.push([index - 1, index]);
    if (path.closed && path.nodes.length > 1) list.push([path.nodes.length - 1, 0]);
    return list;
}

function pathBounds(path) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    function add(point) {
        minX = Math.min(minX, point[0]); maxX = Math.max(maxX, point[0]);
        minY = Math.min(minY, point[1]); maxY = Math.max(maxY, point[1]);
    }
    path.nodes.forEach(function(node) { add([node.x, node.y]); });
    pathSegments(path).forEach(function(pair) {
        const c = segmentControls(path.nodes[pair[0]], path.nodes[pair[1]]);
        for (let k = 1; k < 24; k++) add(bezierPoint(c[0], c[1], c[2], c[3], k / 24));
    });
    return { minX: minX, minY: minY, maxX: maxX, maxY: maxY, w: maxX - minX, h: maxY - minY };
}

// Desenha o caminho dentro do elemento (coordenadas 0..1, traço sem escala).
function renderPathShape(shape) {
    const path = parsePath(shape);
    const fillNone = shape.dataset.fillNone === "true";
    const strokeWidth = parseFloat(shape.dataset.strokeWidth) || 0;
    const pathStroke = strokeSpec(shape);

    shape.innerHTML = "";
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 1 1");
    svg.setAttribute("preserveAspectRatio", "none");
    const element = document.createElementNS(SVG_NS, "path");
    element.setAttribute("d", pathToD(path, 1, 1, 0, 0));
    element.setAttribute("fill-rule", "evenodd");
    let pathFill = fillNone ? "none" : (shape.dataset.color || "#6633ff");
    const pathGradient = fillNone ? null : parseGradient(shape);
    if (pathGradient) pathFill = addEditorGradient(svg, shape, pathGradient);
    element.setAttribute("fill", pathFill);
    if (pathStroke) {
        applyStrokeAttrs(element, pathStroke);
        if (!HEX_COLOR.test(shape.dataset.strokeColor || "")) element.setAttribute("stroke", shape.dataset.strokeColor || "#000000");
    } else {
        element.setAttribute("stroke", "none");
        element.setAttribute("stroke-width", String(strokeWidth));
    }
    element.setAttribute("vector-effect", "non-scaling-stroke");
    svg.appendChild(element);
    shape.appendChild(svg);
}

// Cria o elemento a partir de nós em pixels da prancheta.
function createPathShapeFromPixels(pixelPath, options) {
    const bounds = pathBounds(pixelPath);
    const width = Math.max(bounds.w, 12);
    const height = Math.max(bounds.h, 12);
    const centerX = bounds.minX + bounds.w / 2;
    const centerY = bounds.minY + bounds.h / 2;
    const originX = centerX - width / 2;
    const originY = centerY - height / 2;

    const normalizeList = function(list) {
        return list.map(function(node) {
            const item = {
                x: (node.x - originX) / width,
                y: (node.y - originY) / height,
                i: node.i ? [node.i[0] / width, node.i[1] / height] : null,
                o: node.o ? [node.o[0] / width, node.o[1] / height] : null,
                smooth: Boolean(node.smooth)
            };
            if (node.sym) item.sym = true;
            return item;
        });
    };
    const normalized = { closed: Boolean(pixelPath.closed), nodes: normalizeList(pixelPath.nodes) };
    if (Array.isArray(pixelPath.sub) && pixelPath.sub.length) {
        normalized.sub = pixelPath.sub.map(function(sub) { return { closed: Boolean(sub.closed), nodes: normalizeList(sub.nodes) }; });
    }

    const shape = createShape({
        type: "path",
        path: JSON.stringify(normalized),
        color: options.color,
        fillNone: options.fillNone,
        strokeWidth: options.strokeWidth,
        strokeColor: options.strokeColor,
        width: width + "px",
        height: height + "px",
        left: centerX + "px",
        top: centerY + "px",
        rotation: "0",
        layer: getOrderedShapes().length + 2
    });

    if (options.silent) return shape;
    normalizeLayers();
    selectShape(shape);
    recordHistory();
    return shape;
}

const PATH_PRESETS = {
    triangle: { closed: true, nodes: [{ x: .5, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }] },
    diamond: { closed: true, nodes: [{ x: .5, y: 0 }, { x: 1, y: .5 }, { x: .5, y: 1 }, { x: 0, y: .5 }] },
    pentagon: { closed: true, nodes: [{ x: .5, y: 0 }, { x: 1, y: .38 }, { x: .81, y: 1 }, { x: .19, y: 1 }, { x: 0, y: .38 }] },
    heart: {
        closed: true,
        nodes: [
            { x: .5, y: .95, i: [.35, -.3], o: [-.35, -.3], smooth: true },
            { x: 0, y: .28, i: [0, .17], o: [0, -.18], smooth: true },
            { x: .28, y: 0, i: [-.14, 0], o: [.12, 0], smooth: true },
            { x: .5, y: .18, i: [-.02, -.11], o: [.02, -.11], smooth: true },
            { x: .72, y: 0, i: [-.12, 0], o: [.14, 0], smooth: true },
            { x: 1, y: .28, i: [0, -.18], o: [0, .17], smooth: true }
        ]
    }
};

function addPathPreset(name) {
    const preset = PATH_PRESETS[name];
    if (!preset) return;
    const width = 130, height = name === "heart" ? 120 : 110;
    const centerX = canvas.clientWidth / 2, centerY = canvas.clientHeight / 2 - 60;

    createPathShapeFromPixels({
        closed: true,
        nodes: preset.nodes.map(function(node) {
            return {
                x: centerX - width / 2 + node.x * width,
                y: centerY - height / 2 + node.y * height,
                i: node.i ? [node.i[0] * width, node.i[1] * height] : null,
                o: node.o ? [node.o[0] * width, node.o[1] * height] : null,
                smooth: Boolean(node.smooth)
            };
        })
    }, { color: logoColor.value, fillNone: false, strokeWidth: 0, strokeColor: "#000000" });
}

// ----- Camada de edição (sobreposta à prancheta) -----

function ensureVectorOverlay() {
    if (vectorOverlay && vectorOverlay.isConnected) return vectorOverlay;
    vectorOverlay = document.createElementNS(SVG_NS, "svg");
    vectorOverlay.setAttribute("class", "vector-overlay");
    canvas.appendChild(vectorOverlay);
    vectorOverlay.addEventListener("pointerdown", onOverlayPointerDown);
    vectorOverlay.addEventListener("pointermove", onOverlayPointerMove);
    vectorOverlay.addEventListener("pointerup", onOverlayPointerUp);
    return vectorOverlay;
}

function clearVectorOverlay() {
    if (vectorOverlay) vectorOverlay.innerHTML = "";
}

function svgElement(name, attributes) {
    const element = document.createElementNS(SVG_NS, name);
    Object.keys(attributes).forEach(function(key) { element.setAttribute(key, attributes[key]); });
    return element;
}

function overlayZoom() {
    return Number(zoomRange.value) / 100;
}

// Ponto da tela -> proporção (0..1) da caixa do elemento em edição (desfaz a rotação).
function pointerToNormalized(event) {
    const shape = vectorEdit.shape;
    const rect = canvas.getBoundingClientRect();
    const zoom = overlayZoom();
    const width = shape.offsetWidth;
    const height = shape.offsetHeight;
    const dx = (event.clientX - rect.left) / zoom - (parseFloat(shape.style.left) || 0);
    const dy = (event.clientY - rect.top) / zoom - (parseFloat(shape.style.top) || 0);
    const angle = -(Number(shape.dataset.rotation) || 0) * Math.PI / 180;
    const localX = dx * Math.cos(angle) - dy * Math.sin(angle) + width / 2;
    const localY = dx * Math.sin(angle) + dy * Math.cos(angle) + height / 2;
    return [localX / width, localY / height];
}

function renderVectorOverlay() {
    if (!vectorEdit) return;
    const overlay = ensureVectorOverlay();
    overlay.innerHTML = "";

    const shape = vectorEdit.shape;
    const path = vectorEdit.path;
    const width = shape.offsetWidth;
    const height = shape.offsetHeight;
    const zoom = overlayZoom();
    const unit = 1 / zoom;
    const group = svgElement("g", {
        transform: "translate(" + (parseFloat(shape.style.left) || 0) + " " + (parseFloat(shape.style.top) || 0) + ") rotate(" +
            (Number(shape.dataset.rotation) || 0) + ") translate(" + (-width / 2) + " " + (-height / 2) + ")"
    });
    overlay.appendChild(group);

    // Alvo largo para clicar no traço e criar um nó novo.
    group.appendChild(svgElement("path", {
        d: pathToD(path, width, height, 0, 0),
        fill: "none", stroke: "transparent", "stroke-width": 12 * unit, "data-kind": "seg"
    }));
    group.appendChild(svgElement("path", {
        d: pathToD(path, width, height, 0, 0),
        fill: "none", stroke: "#E9A33B", "stroke-width": 1 * unit, "pointer-events": "none"
    }));

    path.nodes.forEach(function(node, index) {
        const nx = node.x * width;
        const ny = node.y * height;

        ["i", "o"].forEach(function(kind) {
            if (!node[kind]) return;
            const hx = nx + node[kind][0] * width;
            const hy = ny + node[kind][1] * height;
            group.appendChild(svgElement("line", { x1: nx, y1: ny, x2: hx, y2: hy, stroke: "#E9A33B", "stroke-width": unit, "pointer-events": "none" }));
            group.appendChild(svgElement("circle", {
                cx: hx, cy: hy, r: 4 * unit, fill: "#ffffff", stroke: "#E9A33B", "stroke-width": unit,
                "data-kind": kind, "data-index": index
            }));
        });

        const selected = vectorEdit.sel === index;
        const size = 8 * unit;
        const attributes = { fill: selected ? "#E9A33B" : "#ffffff", stroke: "#C98624", "stroke-width": 1.5 * unit, "data-kind": "node", "data-index": index };
        if (node.smooth && node.sym) {
            const r = size / 2 + 1.5 * unit;
            delete attributes.x;
            attributes.points = [[nx, ny - r], [nx + r, ny], [nx, ny + r], [nx - r, ny]].map(function(p) { return p.join(","); }).join(" ");
            group.appendChild(svgElement("polygon", attributes));
        } else if (node.smooth) {
            attributes.cx = nx; attributes.cy = ny; attributes.r = size / 2 + unit;
            group.appendChild(svgElement("circle", attributes));
        } else {
            attributes.x = nx - size / 2; attributes.y = ny - size / 2; attributes.width = size; attributes.height = size;
            group.appendChild(svgElement("rect", attributes));
        }
    });
}

function enterVectorEdit(shape) {
    if (!shape || shape.dataset.type !== "path" || isLocked(shape)) return;
    cancelPen();
    vectorEdit = { shape: shape, path: parsePath(shape), sel: null, drag: null };
    selectionBox.hidden = true;
    editPathButton.textContent = "✔ Concluir edição dos nós";
    syncNodeTools();
    renderVectorOverlay();
}

// Fecha a edição: recalcula a caixa do elemento para abraçar o desenho e registra um passo no histórico.
function exitVectorEdit() {
    if (!vectorEdit) return;
    const edit = vectorEdit;
    vectorEdit = null;
    clearVectorOverlay();
    editPathButton.textContent = "✎ Editar nós";
    syncNodeTools();

    if (!edit.shape.isConnected) return;

    const shape = edit.shape;
    const oldWidth = shape.offsetWidth;
    const oldHeight = shape.offsetHeight;
    const toPixels = function(list) {
        return list.map(function(node) {
            return {
                x: node.x * oldWidth, y: node.y * oldHeight,
                i: node.i ? [node.i[0] * oldWidth, node.i[1] * oldHeight] : null,
                o: node.o ? [node.o[0] * oldWidth, node.o[1] * oldHeight] : null,
                smooth: node.smooth, sym: node.sym
            };
        });
    };
    const pixels = { closed: edit.path.closed, nodes: toPixels(edit.path.nodes) };
    const subPixels = Array.isArray(edit.path.sub) ? edit.path.sub.map(function(sub) { return { closed: sub.closed, nodes: toPixels(sub.nodes) }; }) : null;

    const bounds = pathBounds(pixels);
    const newWidth = Math.max(bounds.w, 12);
    const newHeight = Math.max(bounds.h, 12);
    const localCenterX = bounds.minX + bounds.w / 2;
    const localCenterY = bounds.minY + bounds.h / 2;
    const angle = (Number(shape.dataset.rotation) || 0) * Math.PI / 180;
    const dx = localCenterX - oldWidth / 2;
    const dy = localCenterY - oldHeight / 2;
    const originX = localCenterX - newWidth / 2;
    const originY = localCenterY - newHeight / 2;

    shape.style.left = ((parseFloat(shape.style.left) || 0) + dx * Math.cos(angle) - dy * Math.sin(angle)) + "px";
    shape.style.top = ((parseFloat(shape.style.top) || 0) + dx * Math.sin(angle) + dy * Math.cos(angle)) + "px";
    shape.style.width = newWidth + "px";
    shape.style.height = newHeight + "px";

    const toNorm = function(list) {
        return list.map(function(node) {
            const item = {
                x: (node.x - originX) / newWidth, y: (node.y - originY) / newHeight,
                i: node.i ? [node.i[0] / newWidth, node.i[1] / newHeight] : null,
                o: node.o ? [node.o[0] / newWidth, node.o[1] / newHeight] : null,
                smooth: node.smooth
            };
            if (node.sym) item.sym = true;
            return item;
        });
    };
    const finalPath = { closed: pixels.closed, nodes: toNorm(pixels.nodes) };
    if (subPixels) finalPath.sub = subPixels.map(function(sub) { return { closed: sub.closed, nodes: toNorm(sub.nodes) }; });
    shape.dataset.path = JSON.stringify(finalPath);
    renderPathShape(shape);
    updateSelectionBox();
    updateProperties();
    updateCommonPanel();
    recordHistory();
}

function commitVectorPath() {
    vectorEdit.shape.dataset.path = JSON.stringify(vectorEdit.path);
    renderPathShape(vectorEdit.shape);
    renderVectorOverlay();
}

function onOverlayPointerDown(event) {
    if (!vectorEdit) return;
    const kind = event.target.dataset ? event.target.dataset.kind : null;
    if (!kind) return;

    event.stopPropagation();
    event.preventDefault();

    if (kind === "seg") {
        addNodeOnSegment(pointerToNormalized(event));
        return;
    }

    const index = Number(event.target.dataset.index);

    // Duplo clique num nó (2 cliques rápidos): alterna entre curva e canto.
    if (kind === "node" && vectorEdit.lastNode === index && Date.now() - vectorEdit.lastTime < 350) {
        vectorEdit.lastNode = null;
        vectorEdit.sel = index;
        toggleNodeSmooth(index);
        return;
    }
    vectorEdit.lastNode = kind === "node" ? index : null;
    vectorEdit.lastTime = Date.now();

    vectorEdit.sel = index;
    vectorEdit.drag = { kind: kind, index: vectorEdit.sel };
    vectorOverlay.setPointerCapture(event.pointerId);
    renderVectorOverlay();
}

function onOverlayPointerMove(event) {
    if (!vectorEdit || !vectorEdit.drag) return;
    const drag = vectorEdit.drag;
    const node = vectorEdit.path.nodes[drag.index];
    const point = pointerToNormalized(event);
    const width = vectorEdit.shape.offsetWidth;
    const height = vectorEdit.shape.offsetHeight;

    if (drag.kind === "node") {
        node.x = point[0];
        node.y = point[1];
    } else {
        node[drag.kind] = [point[0] - node.x, point[1] - node.y];
        // Nó suave: a alça oposta acompanha (mesma direção, comprimento próprio). Alt quebra a ligação.
        if (node.smooth && !event.altKey) {
            const other = drag.kind === "i" ? "o" : "i";
            const mine = node[drag.kind];
            const mineLength = Math.hypot(mine[0] * width, mine[1] * height) || 1;
            const otherLength = node[other] ? Math.hypot(node[other][0] * width, node[other][1] * height) : mineLength;
            const factor = node.sym ? -1 : -otherLength / mineLength;
            node[other] = [mine[0] * factor, mine[1] * factor];
        }
    }

    commitVectorPath();
}

function onOverlayPointerUp() {
    if (!vectorEdit || !vectorEdit.drag) return;
    vectorEdit.drag = null; // a sessão de edição inteira vira UM passo do histórico ao concluir
}

function toggleNodeSmooth(index) {
    const nodes = vectorEdit.path.nodes;
    const node = nodes[index];
    const width = vectorEdit.shape.offsetWidth;
    const height = vectorEdit.shape.offsetHeight;

    node.sym = false;
    if (node.smooth) {
        node.smooth = false;
        node.i = null;
        node.o = null;
    } else {
        const previous = nodes[(index - 1 + nodes.length) % nodes.length];
        const next = nodes[(index + 1) % nodes.length];
        const dx = (next.x - previous.x) * width;
        const dy = (next.y - previous.y) * height;
        const length = Math.hypot(dx, dy) || 1;
        const reach = Math.min(Math.hypot((node.x - previous.x) * width, (node.y - previous.y) * height),
            Math.hypot((next.x - node.x) * width, (next.y - node.y) * height)) / 3;
        node.smooth = true;
        node.o = [(dx / length) * reach / width, (dy / length) * reach / height];
        node.i = [-node.o[0], -node.o[1]];
    }

    commitVectorPath();
}

// Clique no traço: cria um nó novo sem alterar a forma (divide a curva).
function addNodeOnSegment(point) {
    const path = vectorEdit.path;
    const width = vectorEdit.shape.offsetWidth;
    const height = vectorEdit.shape.offsetHeight;
    let best = null;

    pathSegments(path).forEach(function(pair) {
        const c = segmentControls(path.nodes[pair[0]], path.nodes[pair[1]]);
        for (let k = 0; k <= 40; k++) {
            const t = k / 40;
            const p = bezierPoint(c[0], c[1], c[2], c[3], t);
            const distance = Math.hypot((p[0] - point[0]) * width, (p[1] - point[1]) * height);
            if (!best || distance < best.distance) best = { distance: distance, pair: pair, t: t, c: c };
        }
    });
    if (!best || best.t <= 0.001 || best.t >= 0.999) return;

    const lerp = function(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
    const c = best.c;
    const a = path.nodes[best.pair[0]];
    const b = path.nodes[best.pair[1]];
    const straight = !a.o && !b.i;
    const q0 = lerp(c[0], c[1], best.t), q1 = lerp(c[1], c[2], best.t), q2 = lerp(c[2], c[3], best.t);
    const r0 = lerp(q0, q1, best.t), r1 = lerp(q1, q2, best.t);
    const s = lerp(r0, r1, best.t);

    const node = straight
        ? { x: s[0], y: s[1], i: null, o: null, smooth: false }
        : { x: s[0], y: s[1], i: [r0[0] - s[0], r0[1] - s[1]], o: [r1[0] - s[0], r1[1] - s[1]], smooth: true };

    if (!straight) {
        a.o = [q0[0] - a.x, q0[1] - a.y];
        b.i = [q2[0] - b.x, q2[1] - b.y];
    }

    const insertAt = best.pair[1] === 0 ? path.nodes.length : best.pair[1];
    path.nodes.splice(insertAt, 0, node);
    vectorEdit.sel = insertAt;
    commitVectorPath();
}

function deleteSelectedNode() {
    if (!vectorEdit || vectorEdit.sel === null) return;
    if (vectorEdit.path.nodes.length <= 2) {
        showNotification("Um caminho precisa de pelo menos 2 nós.");
        return;
    }
    vectorEdit.path.nodes.splice(vectorEdit.sel, 1);
    vectorEdit.sel = null;
    commitVectorPath();
}

// ----- Ferramenta Bézier (id interno: pen) -----

function startPen() {
    selectShape(null);
    exitVectorEdit();
    penState = { nodes: [], dragging: null, lastTime: 0 };
    canvas.style.cursor = "crosshair";
    renderPenOverlay();
    showNotification("Bézier: clique para pontos, arraste para curvas. Enter/duplo clique termina; clique no 1º ponto fecha; Esc cancela.", 5000);
}

function cancelPen() {
    if (!penState) return;
    penState = null;
    canvas.style.cursor = "default";
    clearVectorOverlay();
}

function renderPenOverlay() {
    const overlay = ensureVectorOverlay();
    overlay.innerHTML = "";
    if (!penState || !penState.nodes.length) return;
    const unit = 1 / overlayZoom();
    const path = { closed: false, nodes: penState.nodes.map(function(node) { return { x: node.x, y: node.y, i: node.i, o: node.o }; }) };
    overlay.appendChild(svgElement("path", { d: pathToD(path, 1, 1, 0, 0), fill: "none", stroke: "#E9A33B", "stroke-width": 1.5 * unit, "pointer-events": "none" }));
    penState.nodes.forEach(function(node, index) {
        overlay.appendChild(svgElement("rect", {
            x: node.x - 4 * unit, y: node.y - 4 * unit, width: 8 * unit, height: 8 * unit,
            fill: index === 0 ? "#E9A33B" : "#ffffff", stroke: "#C98624", "stroke-width": unit, "pointer-events": "none"
        }));
    });
}

function finishPen(closed) {
    if (!penState) return;
    const nodes = penState.nodes;
    const continuing = penState.continueOf && penState.continueOf.isConnected ? penState.continueOf : null;
    cancelPen();
    setActiveRailTool("select");

    if (nodes.length < 2) {
        showNotification("A ferramenta Bézier precisa de pelo menos 2 pontos.");
        return;
    }

    const shape = createPathShapeFromPixels({ closed: closed, nodes: nodes }, continuing
        ? Object.assign(pathStyleOptions(continuing), { silent: true, fillNone: closed ? false : continuing.dataset.fillNone === "true" })
        : closed
        ? { color: logoColor.value, fillNone: false, strokeWidth: 0, strokeColor: "#000000" }
        : { color: logoColor.value, fillNone: true, strokeWidth: 4, strokeColor: logoColor.value });
    if (continuing) {
        copyPathAppearance(continuing, shape);
        shape.dataset.layer = continuing.dataset.layer;
        continuing.replaceWith(shape);
        normalizeLayers();
        selectShape(shape);
        recordHistory();
        showNotification("Caminho continuado.");
        return shape;
    }
    showNotification(closed ? "Forma criada." : "Linha criada. Use \"Editar nós\" para ajustar as curvas.");
    return shape;
}

// Capturado antes do tratamento normal da prancheta.
canvas.addEventListener("pointerdown", function(event) {
    if (vectorEdit && !(vectorOverlay && vectorOverlay.contains(event.target))) {
        // Clicar fora dos nós conclui a edição (o clique segue normalmente).
        exitVectorEdit();
        return;
    }

    if (!penState) return;
    if (event.target.closest && event.target.closest("[data-resize]")) return;
    event.preventDefault();
    event.stopImmediatePropagation();

    const rect = canvas.getBoundingClientRect();
    const zoom = overlayZoom();
    const x = (event.clientX - rect.left) / zoom;
    const y = (event.clientY - rect.top) / zoom;
    const nodes = penState.nodes;

    // Duplo clique (por contagem do navegador ou por 2 cliques rápidos no mesmo ponto): termina sem criar ponto extra.
    const last = nodes[nodes.length - 1];
    const quickRepeat = last && Date.now() - penState.lastTime < 350 && Math.hypot(x - last.x, y - last.y) < 6 / zoom;
    if (event.detail >= 2 || quickRepeat) { finishPen(false); return; }
    penState.lastTime = Date.now();

    if (nodes.length >= 2 && Math.hypot(x - nodes[0].x, y - nodes[0].y) < 8 / zoom) {
        finishPen(true);
        return;
    }

    const node = { x: x, y: y, i: null, o: null, smooth: false };
    nodes.push(node);
    penState.dragging = node;
    canvas.setPointerCapture(event.pointerId);
    renderPenOverlay();
}, true);

canvas.addEventListener("pointermove", function(event) {
    if (!penState || !penState.dragging) return;
    const rect = canvas.getBoundingClientRect();
    const zoom = overlayZoom();
    const node = penState.dragging;
    const dx = (event.clientX - rect.left) / zoom - node.x;
    const dy = (event.clientY - rect.top) / zoom - node.y;
    if (Math.hypot(dx, dy) > 3) {
        node.o = [dx, dy];
        node.i = [-dx, -dy];
        node.smooth = true;
        renderPenOverlay();
    }
}, true);

canvas.addEventListener("pointerup", function() {
    if (penState) penState.dragging = null;
}, true);

canvas.addEventListener("dblclick", function(event) {
    const shape = event.target.closest ? event.target.closest(".shape") : null;
    if (shape && shape.dataset.type === "path" && !penState) enterVectorEdit(shape);
});

// Teclas da ferramenta Bézier e da edição de nós. Devolve true se tratou a tecla.
function handleVectorKeys(event) {
    if (penState) {
        if (event.key === "Enter") { event.preventDefault(); finishPen(false); return true; }
        if (event.key === "Escape") { event.preventDefault(); cancelPen(); setActiveRailTool("select"); return true; }
        return false;
    }
    if (vectorEdit) {
        if (event.key === "Delete" || event.key === "Backspace") { event.preventDefault(); deleteSelectedNode(); return true; }
        if (event.key === "Escape" || event.key === "Enter") { event.preventDefault(); exitVectorEdit(); return true; }
    }
    if ((event.key === "p" || event.key === "P") && !event.ctrlKey && !event.metaKey && !editorView.hidden) {
        setActiveRailTool("pen");
        startPen();
        return true;
    }
    return false;
}

// ----- Painel do caminho (contorno, preenchimento, fechar) -----

function updatePathPanel() {
    const isPath = Boolean(selectedShape) && !extraSelection.size && selectedShape.dataset.type === "path";
    pathProperties.hidden = !isPath;
    if (!isPath) return;

    const path = parsePath(selectedShape);
    pathFillNone.checked = selectedShape.dataset.fillNone === "true";
    pathStrokeColor.value = selectedShape.dataset.strokeColor || "#000000";
    pathStrokeWidth.value = parseFloat(selectedShape.dataset.strokeWidth) || 0;
    pathStrokeValue.textContent = pathStrokeWidth.value + " px";
    pathClosed.checked = path.closed;
}

function changePathStyle() {
    if (!selectedShape || selectedShape.dataset.type !== "path") return;
    if (pathFillNone.checked) selectedShape.dataset.fillNone = "true";
    else delete selectedShape.dataset.fillNone;
    selectedShape.dataset.strokeColor = pathStrokeColor.value;
    selectedShape.dataset.strokeWidth = String(pathStrokeWidth.value);
    pathStrokeValue.textContent = pathStrokeWidth.value + " px";

    const path = parsePath(selectedShape);
    path.closed = pathClosed.checked;
    selectedShape.dataset.path = JSON.stringify(path);
    renderPathShape(selectedShape);
    scheduleHistory();
}

[pathFillNone, pathStrokeColor, pathStrokeWidth, pathClosed].forEach(function(control) {
    control.addEventListener("input", changePathStyle);
    control.addEventListener("change", changePathStyle);
});

editPathButton.addEventListener("click", function() {
    if (vectorEdit) exitVectorEdit();
    else enterVectorEdit(selectedShape);
});

railShapesFlyout.querySelectorAll("[data-rail-path]").forEach(function(button) {
    button.addEventListener("click", function() {
        useSelectTool();
        addPathPreset(button.dataset.railPath);
        railShapesFlyout.hidden = true;
    });
});

railToolButtons.forEach(function(button) {
    button.addEventListener("click", function() {
        if (button.dataset.editorTool === "pen") {
            setActiveRailTool("pen");
            startPen();
        } else {
            cancelPen();
        }
    });
});



// ==========================================
// EFEITOS: DEGRADÊ E SOMBRA
// ==========================================
// Guardados em data-gradient e data-shadow (JSON), salvos no projeto, desfeitos/refeitos junto com o resto
// e exportados no SVG/PNG com a mesma geometria do editor.
let svgEffectCounter = 0;
const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const fxObserver = typeof ResizeObserver === "function" ? new ResizeObserver(function(entries) {
    entries.forEach(function(entry) {
        const shape = entry.target;
        const w = parseFloat(shape.style.width) || 0;
        const h = parseFloat(shape.style.height) || 0;
        if (!shape.isConnected || (shape._fxW === w && shape._fxH === h)) return;
        if (vectorEdit && vectorEdit.shape === shape) return;
        applyEffects(shape);
    });
}) : null;

function supportsGradient(shape) {
    const type = shape.dataset.type;
    if (type === "path" || type === "hexagon") return true;
    if (["circle", "square", "rectangle"].indexOf(type) === -1) return false;
    return !(Number(shape.dataset.strokeWidth) > 0);
}

function parseGradient(shape) {
    if (!shape.dataset.gradient || !supportsGradient(shape)) return null;
    try {
        const g = JSON.parse(shape.dataset.gradient);
        if (g && (g.type === "linear" || g.type === "radial")) {
            let stops = [];
            if (Array.isArray(g.stops)) {
                stops = g.stops.map(function(s) {
                    return { o: Math.max(0, Math.min(1, Number(s.o))), c: s.c, a: s.a === undefined ? 1 : Math.max(0, Math.min(1, Number(s.a))) };
                }).filter(function(s) { return HEX_COLOR.test(s.c) && isFinite(s.o) && isFinite(s.a); });
            }
            if (stops.length < 2 || stops.length > 12) {
                if (!HEX_COLOR.test(g.c1) || !HEX_COLOR.test(g.c2)) return null;
                stops = [{ o: 0, c: g.c1, a: 1 }, { o: 1, c: g.c2, a: 1 }];
            }
            stops.sort(function(a, b) { return a.o - b.o; });
            return { type: g.type, c1: stops[0].c, c2: stops[stops.length - 1].c, angle: Number(g.angle) || 0, stops: stops };
        }
    } catch (error) { /* gradiente inválido: ignorado */ }
    return null;
}

function parseShadow(shape) {
    if (!shape.dataset.shadow) return null;
    try {
        const s = JSON.parse(shape.dataset.shadow);
        if (s && HEX_COLOR.test(s.color)) {
            return {
                x: Number(s.x) || 0, y: Number(s.y) || 0,
                blur: Math.max(0, Number(s.blur) || 0),
                color: s.color,
                opacity: Math.max(0, Math.min(1, s.opacity === undefined ? 0.5 : Number(s.opacity)))
            };
        }
    } catch (error) { /* sombra inválida: ignorada */ }
    return null;
}

function hexToRgb(hex) {
    return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

function gradientCSS(g) {
    const list = g.stops.map(function(s) { return stopColorCSS(s) + " " + Math.round(s.o * 1000) / 10 + "%"; }).join(", ");
    return g.type === "radial"
        ? `radial-gradient(ellipse farthest-corner at 50% 50%, ${list})`
        : `linear-gradient(${g.angle}deg, ${list})`;
}

function shadowCSS(s) {
    const rgb = hexToRgb(s.color);
    return `drop-shadow(${s.x}px ${s.y}px ${s.blur}px rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${s.opacity}))`;
}

// Gradiente em pixels, com origem no CENTRO da caixa (mesma regra do CSS: a linha do degradê toca os cantos).
function gradientMarkup(g, id, w, h, originX, originY, transformPrefix) {
    const stops = g.stops.map(function(s) {
        return `<stop offset="${Math.round(s.o * 1000) / 1000}" stop-color="${s.c}"${s.a < 1 ? ` stop-opacity="${Math.round(s.a * 1000) / 1000}"` : ""}/>`;
    }).join("");
    if (g.type === "radial") {
        const rx = w / 2 * Math.SQRT2;
        const ry = h / 2 * Math.SQRT2;
        const transform = `${transformPrefix}translate(${originX} ${originY}) scale(${rx} ${ry})`;
        return `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="${transform}">${stops}</radialGradient>`;
    }
    const rad = g.angle * Math.PI / 180;
    const dx = Math.sin(rad);
    const dy = -Math.cos(rad);
    const half = (Math.abs(w * dx) + Math.abs(h * dy)) / 2;
    const transform = transformPrefix ? ` gradientTransform="${transformPrefix.trim()}"` : "";
    return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${originX - dx * half}" y1="${originY - dy * half}" x2="${originX + dx * half}" y2="${originY + dy * half}"${transform}>${stops}</linearGradient>`;
}

// Exportação: devolve o "fill" e as definições necessárias.
function svgGradientPaint(shape, w, h, color) {
    const g = ["path", "hexagon", "circle", "square", "rectangle"].indexOf(shape.dataset.type) !== -1 && shape.dataset.fillNone !== "true" ? parseGradient(shape) : null;
    if (!g) return { paint: color, defs: "" };
    svgEffectCounter++;
    const id = "gr" + svgEffectCounter;
    return { paint: `url(#${id})`, defs: `<defs>${gradientMarkup(g, id, w, h, 0, 0, "")}</defs>` };
}

// Editor (SVG interno com viewBox 0..1): o gradiente é definido em pixels e reduzido por scale(1/w, 1/h).
function addEditorGradient(svg, shape, g) {
    const w = parseFloat(shape.style.width) || shape.offsetWidth || 1;
    const h = parseFloat(shape.style.height) || shape.offsetHeight || 1;
    shape._fxW = w;
    shape._fxH = h;
    editorGradientCounter++;
    const id = "eg" + editorGradientCounter;
    const defs = document.createElementNS(SVG_NS, "defs");
    defs.innerHTML = gradientMarkup(g, id, w, h, w / 2, h / 2, `scale(${1 / w} ${1 / h}) `);
    svg.appendChild(defs);
    if (fxObserver) fxObserver.observe(shape);
    return `url(#${id})`;
}
let editorGradientCounter = 0;

function shadowFilterSVG(s, id, canvasWidth, canvasHeight) {
    const rgb = hexToRgb(s.color);
    void rgb;
    return `<defs><filter id="${id}" filterUnits="userSpaceOnUse" x="${-canvasWidth}" y="${-canvasHeight}" width="${canvasWidth * 3}" height="${canvasHeight * 3}" color-interpolation-filters="sRGB">` +
        `<feGaussianBlur in="SourceAlpha" stdDeviation="${s.blur}" result="b"/>` +
        `<feOffset in="b" dx="${s.x}" dy="${s.y}" result="o"/>` +
        `<feFlood flood-color="${s.color}" flood-opacity="${s.opacity}" result="c"/>` +
        `<feComposite in="c" in2="o" operator="in" result="sh"/>` +
        `<feMerge><feMergeNode in="sh"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;
}

function applyEffects(shape) {
    const type = shape.dataset.type;
    const gradient = parseGradient(shape);
    const shadow = parseShadow(shape);
    shape.style.filter = shadow ? shadowCSS(shadow) : "";
    if (type === "image") applyImageState(shape);
    applyShapeMasks(shape);
    applyBlend(shape);

    if (type === "path") {
        renderPathShape(shape);
        return;
    }

    if (type === "hexagon") {
        // clip-path corta a sombra (o recorte vem depois do filtro): com sombra, o hexágono é desenhado como SVG.
        const hexStroke = strokeSpec(shape);
        if (shadow || hexStroke) {
            const w = parseFloat(shape.style.width) || 1;
            const h = parseFloat(shape.style.height) || 1;
            shape._fxW = w;
            shape._fxH = h;
            shape.innerHTML = "";
            const svg = document.createElementNS(SVG_NS, "svg");
            svg.setAttribute("viewBox", "0 0 1 1");
            svg.setAttribute("preserveAspectRatio", "none");
            svg.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;overflow:visible";
            const polygon = document.createElementNS(SVG_NS, "polygon");
            polygon.setAttribute("points", "0.25,0 0.75,0 1,0.5 0.75,1 0.25,1 0,0.5");
            polygon.setAttribute("fill", gradient ? addEditorGradient(svg, shape, gradient) : (shape.dataset.color || "#6633ff"));
            if (hexStroke) {
                applyStrokeAttrs(polygon, hexStroke);
                polygon.setAttribute("vector-effect", "non-scaling-stroke");
            }
            svg.appendChild(polygon);
            shape.appendChild(svg);
            shape.style.clipPath = "none";
            shape.style.backgroundImage = "none";
            shape.style.setProperty("background-color", "transparent", "important");
        } else {
            shape.innerHTML = "";
            shape.style.clipPath = "";
            shape.style.removeProperty("background-color");
            shape.style.backgroundColor = shape.dataset.color || "#6633ff";
            shape.style.backgroundImage = gradient ? gradientCSS(gradient) : "";
        }
        return;
    }

    if (["circle", "square", "rectangle"].indexOf(type) !== -1) {
        applyBasicFill(shape, gradient);
        applyOutline(shape);
    }
}

// Degradê com transparência: o CSS mistura as cores com alfa pré-multiplicado e o SVG não, então os
// degradês com paradas translúcidas são desenhados também como SVG no editor (igual à exportação).
function applyBasicFill(shape, gradient) {
    const old = shape.querySelector(":scope > svg.fill-layer");
    if (old) old.remove();
    const translucent = gradient && gradient.stops.some(function(s) { return s.a < 1; });
    if (!translucent) {
        shape.style.backgroundImage = gradient ? gradientCSS(gradient) : "";
        shape.style.removeProperty("background-color");
        if (Number(shape.dataset.strokeWidth) > 0) shape.style.backgroundColor = "transparent"; // anel (contorno antigo): vazado
        else if (shape.dataset.color) shape.style.backgroundColor = shape.dataset.color;
        return;
    }
    const w = parseFloat(shape.style.width) || shape.offsetWidth || 1;
    const h = parseFloat(shape.style.height) || shape.offsetHeight || 1;
    shape._fxW = w;
    shape._fxH = h;
    if (fxObserver) fxObserver.observe(shape);
    shape.style.backgroundImage = "none";
    shape.style.setProperty("background-color", "transparent", "important");
    editorGradientCounter++;
    const id = "eg" + editorGradientCounter;
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "fill-layer");
    svg.setAttribute("viewBox", "0 0 " + w + " " + h);
    svg.setAttribute("preserveAspectRatio", "none");
    svg.style.cssText = "position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none;display:block";
    const defs = document.createElementNS(SVG_NS, "defs");
    defs.innerHTML = gradientMarkup(gradient, id, w, h, w / 2, h / 2, "");
    svg.appendChild(defs);
    let element;
    if (shape.dataset.type === "circle") {
        element = svgElement("ellipse", { cx: w / 2, cy: h / 2, rx: w / 2, ry: h / 2 });
    } else {
        const radius = shape.dataset.type === "square" ? 5 : 3;
        element = svgElement("rect", { x: 0, y: 0, width: w, height: h, rx: radius, ry: radius });
    }
    element.setAttribute("fill", "url(#" + id + ")");
    svg.appendChild(element);
    shape.insertBefore(svg, shape.firstChild);
}

// ----- painel
const gradientEnable = document.getElementById("gradientEnable");
const gradientOptions = document.getElementById("gradientOptions");
const gradientBlock = document.getElementById("gradientBlock");
const gradientType = document.getElementById("gradientType");
const gradientColor1 = document.getElementById("gradientColor1");
const gradientColor2 = document.getElementById("gradientColor2");
const gradientAngle = document.getElementById("gradientAngle");
const gradientAngleValue = document.getElementById("gradientAngleValue");
const gradientAngleRow = document.getElementById("gradientAngleRow");
const shadowEnable = document.getElementById("shadowEnable");
const shadowOptions = document.getElementById("shadowOptions");
const shadowX = document.getElementById("shadowX");
const shadowY = document.getElementById("shadowY");
const shadowBlur = document.getElementById("shadowBlur");
const shadowColor = document.getElementById("shadowColor");
const shadowOpacity = document.getElementById("shadowOpacity");

function syncEffectsPanel() {
    if (!selectedShape || extraSelection.size) return;
    const shape = selectedShape;
    const canGradient = supportsGradient(shape);
    gradientBlock.hidden = !canGradient;
    const g = parseGradient(shape);
    gradientEnable.checked = Boolean(g);
    gradientOptions.hidden = !g;
    if (g) {
        gradientType.value = g.type;
        gradientColor1.value = g.c1;
        gradientColor2.value = g.c2;
        gradientAngle.value = g.angle;
        gradientAngleValue.textContent = g.angle + "°";
        gradientAngleRow.hidden = g.type === "radial";
    }
    shapeColor.disabled = shape.dataset.type === "image" || Boolean(g);

    const s = parseShadow(shape);
    shadowEnable.checked = Boolean(s);
    shadowOptions.hidden = !s;
    if (s) {
        shadowX.value = s.x; shadowY.value = s.y; shadowBlur.value = s.blur;
        shadowColor.value = s.color; shadowOpacity.value = Math.round(s.opacity * 100);
        document.getElementById("shadowXValue").textContent = s.x + " px";
        document.getElementById("shadowYValue").textContent = s.y + " px";
        document.getElementById("shadowBlurValue").textContent = s.blur + " px";
        document.getElementById("shadowOpacityValue").textContent = Math.round(s.opacity * 100) + " %";
    }
}

function commitGradientFromPanel() {
    if (!selectedShape || extraSelection.size) return;
    if (!gradientEnable.checked) {
        delete selectedShape.dataset.gradient;
    } else {
        const previous = parseGradient(selectedShape);
        const draft = { type: gradientType.value, c1: gradientColor1.value, c2: gradientColor2.value, angle: Number(gradientAngle.value) || 0 };
        if (previous) {
            // mantém paradas intermediárias e opacidades; as pontas seguem os seletores de cor
            const stops = previous.stops.map(function(s) { return { o: s.o, c: s.c, a: s.a }; });
            stops[0].c = draft.c1; stops[stops.length - 1].c = draft.c2;
            selectedShape.dataset.gradient = stopsToGradientJSON(draft, stops);
        } else {
            selectedShape.dataset.gradient = JSON.stringify(draft);
        }
    }
    applyEffects(selectedShape);
    syncEffectsPanel();
    scheduleHistory();
}

gradientEnable.addEventListener("change", function() {
    if (!selectedShape || extraSelection.size) return;
    if (gradientEnable.checked && !selectedShape.dataset.gradient) {
        gradientColor1.value = HEX_COLOR.test(selectedShape.dataset.color || "") ? selectedShape.dataset.color : "#6633ff";
        gradientColor2.value = "#32baff";
        gradientType.value = "linear";
        gradientAngle.value = 90;
    }
    if (gradientEnable.checked && selectedShape.dataset.fillNone === "true") {
        delete selectedShape.dataset.fillNone; // degradê precisa de preenchimento
    }
    commitGradientFromPanel();
});
[gradientType, gradientColor1, gradientColor2, gradientAngle].forEach(function(input) {
    input.addEventListener("input", commitGradientFromPanel);
});

function commitShadowFromPanel() {
    if (!selectedShape || extraSelection.size) return;
    if (!shadowEnable.checked) {
        delete selectedShape.dataset.shadow;
    } else {
        selectedShape.dataset.shadow = JSON.stringify({
            x: Number(shadowX.value), y: Number(shadowY.value), blur: Number(shadowBlur.value),
            color: shadowColor.value, opacity: Number(shadowOpacity.value) / 100
        });
    }
    applyEffects(selectedShape);
    syncEffectsPanel();
    updateSelectionBox();
    scheduleHistory();
}

shadowEnable.addEventListener("change", function() {
    if (!selectedShape || extraSelection.size) return;
    if (shadowEnable.checked && !selectedShape.dataset.shadow) {
        shadowX.value = 4; shadowY.value = 6; shadowBlur.value = 12; shadowColor.value = "#000000"; shadowOpacity.value = 50;
    }
    commitShadowFromPanel();
});
[shadowX, shadowY, shadowBlur, shadowColor, shadowOpacity].forEach(function(input) {
    input.addEventListener("input", commitShadowFromPanel);
});


// ==========================================
// BIBLIOTECA DE RECURSOS: MODELOS, ÍCONES E PALETAS
// ==========================================
// Tudo é local (nenhuma foto ou serviço externo). Os modelos usam os mesmos elementos do editor
// (formas, caminhos, texto, degradês, sombras), então ficam 100% editáveis depois de aplicados.
const LT = {
    rect: function(x, y, w, h, color, o) { return Object.assign({ type: "rectangle", x: x + w / 2, y: y + h / 2, w: w, h: h, color: color }, o); },
    circle: function(cx, cy, d, color, o) { return Object.assign({ type: "circle", x: cx, y: cy, w: d, h: d, color: color }, o); },
    hex: function(cx, cy, w, h, color, o) { return Object.assign({ type: "hexagon", x: cx, y: cy, w: w, h: h, color: color }, o); },
    text: function(text, cx, cy, w, size, color, o) { return Object.assign({ type: "text", text: text, x: cx, y: cy, w: w, size: size, color: color }, o); },
    grad: function(type, angle, c1, c2) { return JSON.stringify({ type: type, c1: c1, c2: c2, angle: angle }); },
    shadow: function(x, y, blur, color, opacity) { return JSON.stringify({ x: x, y: y, blur: blur, color: color, opacity: opacity }); }
};

function buildLibraryTemplates() {
    const g = LT.grad, sh = LT.shadow, R = LT.rect, C = LT.circle, H = LT.hex, T = LT.text;
    const brand = ["#6633ff", "#32baff"];
    return [
        {
            id: "logo-circulo", title: "Logo círculo gradiente", category: "logo", label: "Logo · Quadrado", size: [800, 800], bg: "#ffffff",
            search: "logo marca círculo gradiente letra inicial",
            items: [
                C(400, 330, 300, "#6633ff", { gradient: g("linear", 135, brand[0], brand[1]), shadow: sh(0, 16, 30, "#6633ff", 0.35) }),
                T("S", 400, 330, 300, 190, "#ffffff", { weight: "700", font: "Georgia" }),
                T("SUA MARCA", 400, 590, 720, 64, "#0b0d14", { weight: "700", spacing: 8 }),
                T("SLOGAN DA SUA EMPRESA", 400, 665, 720, 22, "#6b7280", { spacing: 6 })
            ]
        },
        {
            id: "logo-hexagono", title: "Logo hexágono", category: "logo", label: "Logo · Quadrado", size: [800, 800], bg: "#0b0d14",
            search: "logo marca hexágono tecnologia escuro",
            items: [
                H(400, 320, 320, 280, "#32baff", { gradient: g("linear", 90, brand[1], brand[0]) }),
                H(400, 320, 210, 182, "#0b0d14"),
                T("N", 400, 320, 200, 120, "#ffffff", { weight: "700" }),
                T("NOME", 400, 580, 720, 70, "#ffffff", { weight: "700", spacing: 14 }),
                T("CONSULTORIA & DESIGN", 400, 650, 720, 20, "#32baff", { spacing: 8 })
            ]
        },
        {
            id: "logo-monograma", title: "Logo monograma", category: "logo", label: "Logo · Quadrado", size: [800, 800], bg: "#f5efe6",
            search: "logo monograma ateliê elegante anel",
            items: [
                C(400, 320, 300, "#3b2f2f", { strokeWidth: 12, strokeColor: "#3b2f2f" }),
                C(400, 320, 262, "#b89b70", { strokeWidth: 3, strokeColor: "#b89b70" }),
                T("AB", 400, 320, 260, 110, "#3b2f2f", { weight: "700", font: "Georgia", spacing: 4 }),
                T("ATELIÊ BELLA", 400, 570, 720, 52, "#3b2f2f", { weight: "700", font: "Georgia", spacing: 6 }),
                R(350, 625, 100, 3, "#b89b70"),
                T("DESDE 2026", 400, 680, 720, 20, "#8b7658", { spacing: 8 })
            ]
        },
        {
            id: "banner-site", title: "Banner de site", category: "banner", label: "Banner · 1500×500", size: [1500, 500], bg: "#0b0d14",
            search: "banner site cabeçalho capa tecnologia",
            items: [
                R(0, 0, 1500, 500, "#111522", { gradient: g("linear", 120, "#1a1250", "#0b0d14") }),
                C(1280, 120, 520, "#6633ff", { opacity: 0.3 }),
                C(1400, 430, 300, "#32baff", { opacity: 0.25 }),
                T("SOLUÇÕES DIGITAIS", 450, 120, 700, 20, "#32baff", { weight: "700", spacing: 6, align: "left" }),
                T("Transforme ideias\nem resultados", 450, 250, 700, 64, "#ffffff", { weight: "700", align: "left", lh: "1.1" }),
                T("Plataforma simples para criar, publicar e crescer.", 450, 360, 700, 24, "#b7c0d4", { align: "left" }),
                R(100, 410, 220, 56, "#6633ff", { gradient: g("linear", 90, brand[0], brand[1]) }),
                T("COMEÇAR AGORA", 210, 438, 220, 18, "#ffffff", { weight: "700", spacing: 2 })
            ]
        },
        {
            id: "anuncio-promo", title: "Anúncio promocional", category: "banner", label: "Banner · 1200×628", size: [1200, 628], bg: "#fff7ed",
            search: "anúncio promoção desconto loja banner",
            items: [
                R(700, 0, 500, 628, "#ff6b35"),
                C(950, 314, 360, "#ffffff", { opacity: 0.2 }),
                C(1100, 520, 200, "#ffd166"),
                T("PROMOÇÃO\nDE VERÃO", 340, 230, 560, 72, "#1f2937", { weight: "700", align: "left", lh: "1.05" }),
                T("Até 40% de desconto em toda a loja", 340, 370, 560, 28, "#4b5563", { align: "left" }),
                R(60, 440, 240, 60, "#1f2937"),
                T("COMPRE AGORA", 180, 470, 240, 20, "#ffffff", { weight: "700", spacing: 2 }),
                T("40%", 950, 314, 340, 150, "#ffffff", { weight: "700", shadow: sh(0, 8, 16, "#000000", 0.25) })
            ]
        },
        {
            id: "story-live", title: "Story ao vivo", category: "social", label: "Redes sociais · Story", size: [1080, 1920], bg: "#0b0d14",
            search: "story instagram vertical live evento gradiente",
            items: [
                R(0, 0, 1080, 1920, "#6633ff", { gradient: g("linear", 160, "#6633ff", "#0b0d14") }),
                C(900, 300, 500, "#32baff", { opacity: 0.25 }),
                C(100, 1500, 600, "#ffffff", { opacity: 0.08 }),
                T("SEXTA-FEIRA  ·  20H", 540, 420, 900, 30, "#bdefff", { weight: "700", spacing: 10 }),
                T("LIVE\nESPECIAL", 540, 820, 950, 190, "#ffffff", { weight: "700", spacing: -4, lh: "1" }),
                T("Perguntas, bastidores e novidades ao vivo", 540, 1180, 980, 40, "#e5e7ff"),
                R(290, 1450, 500, 110, "#ffffff"),
                T("TOQUE PARA ASSISTIR", 540, 1505, 500, 30, "#0b0d14", { weight: "700", spacing: 3 })
            ]
        },
        {
            id: "post-citacao", title: "Post de citação", category: "social", label: "Redes sociais · Quadrado", size: [1080, 1080], bg: "#111522",
            search: "post citação frase quadrado instagram",
            items: [
                T("“", 220, 250, 200, 280, "#32baff", { font: "Georgia", weight: "700", align: "left" }),
                T("O design é a\nforma mais\ninteligente de\ncontar uma história.", 540, 580, 840, 72, "#ffffff", { font: "Georgia", align: "left", lh: "1.2" }),
                R(120, 880, 120, 6, "#6633ff", { gradient: g("linear", 90, brand[0], brand[1]) }),
                T("NOME DO AUTOR", 420, 950, 600, 28, "#9aa4bf", { weight: "700", spacing: 6, align: "left" })
            ]
        },
        {
            id: "cartao-frente", title: "Cartão de visita — frente", category: "card", label: "Cartão · 1050×600", size: [1050, 600], bg: "#ffffff",
            search: "cartão de visita frente profissional contato",
            items: [
                R(0, 0, 24, 600, "#6633ff", { gradient: g("linear", 180, brand[0], brand[1]) }),
                T("MARIA SOUZA", 490, 230, 800, 64, "#0b0d14", { weight: "700", spacing: 2, align: "left" }),
                T("Designer de Marca", 490, 300, 800, 28, "#6633ff", { align: "left" }),
                R(90, 350, 80, 4, "#32baff"),
                T("maria@seudominio.com\n(11) 90000-0000\nseudominio.com", 490, 460, 800, 26, "#4b5563", { align: "left", lh: "1.5" }),
                H(900, 300, 200, 174, "#6633ff", { gradient: g("linear", 135, brand[0], brand[1]) }),
                T("M", 900, 300, 180, 90, "#ffffff", { weight: "700", font: "Georgia" })
            ]
        },
        {
            id: "cartao-verso", title: "Cartão de visita — verso", category: "card", label: "Cartão · 1050×600", size: [1050, 600], bg: "#0b0d14",
            search: "cartão de visita verso logo escuro",
            items: [
                C(525, 220, 140, "#6633ff", { gradient: g("linear", 135, brand[0], brand[1]), shadow: sh(0, 10, 22, "#6633ff", 0.4) }),
                T("S", 525, 220, 140, 80, "#ffffff", { weight: "700", font: "Georgia" }),
                T("SUA MARCA", 525, 390, 800, 54, "#ffffff", { weight: "700", spacing: 10 }),
                T("slogan ou endereço do negócio", 525, 460, 800, 24, "#9aa4bf", { spacing: 3 }),
                R(475, 510, 100, 4, "#32baff")
            ]
        },
        {
            id: "slide-titulo", title: "Slide de título", category: "slides", label: "Apresentação · 16:9", size: [1280, 720], bg: "#0b0d14",
            search: "apresentação slide título capa 16:9",
            items: [
                R(0, 0, 1280, 720, "#111522", { gradient: g("linear", 130, "#111522", "#0b0d14") }),
                C(1050, 200, 600, "#6633ff", { opacity: 0.35 }),
                C(1150, 560, 360, "#32baff", { opacity: 0.22 }),
                T("APRESENTAÇÃO  ·  2026", 570, 200, 900, 22, "#32baff", { weight: "700", spacing: 6, align: "left" }),
                T("Título da sua\napresentação", 620, 360, 1000, 84, "#ffffff", { weight: "700", align: "left", lh: "1.1" }),
                T("Subtítulo ou nome do apresentador", 620, 520, 1000, 30, "#b7c0d4", { align: "left" }),
                R(120, 590, 120, 6, "#6633ff", { gradient: g("linear", 90, brand[0], brand[1]) })
            ]
        },
        {
            id: "slide-topicos", title: "Slide com três tópicos", category: "slides", label: "Apresentação · 16:9", size: [1280, 720], bg: "#f8fafc",
            search: "apresentação slide tópicos três cartões",
            items: [].concat(
                [T("Três pontos principais", 580, 110, 1000, 56, "#0b0d14", { weight: "700", align: "left" })],
                [80, 465, 850].reduce(function(list, x, index) {
                    return list.concat([
                        R(x, 220, 350, 380, "#ffffff", { shadow: sh(0, 10, 24, "#0b0d14", 0.12) }),
                        C(x + 70, 310, 80, "#6633ff", { gradient: g("linear", 135, brand[0], brand[1]) }),
                        T(String(index + 1), x + 70, 310, 80, 40, "#ffffff", { weight: "700" }),
                        T("Ponto " + (index + 1), x + 175, 420, 310, 32, "#0b0d14", { weight: "700" }),
                        T("Explique a ideia em duas\nou três linhas curtas.", x + 175, 505, 310, 22, "#4b5563", { lh: "1.4" })
                    ]);
                }, [])
            )
        }
    ];
}

const LIBRARY_TEMPLATES = buildLibraryTemplates();

// (Etapa 28) Implementação única, com suporte a path/rot/italic/opacity/contorno; antes era sobrescrita no fim do arquivo.
function libraryItemToShape(item, layer) {
    const base = {
        type: item.type, color: item.color, width: item.w + "px", height: item.type === "text" ? "auto" : item.h + "px",
        left: item.x + "px", top: item.y + "px", rotation: String(item.rot || 0), layer: layer,
        gradient: item.gradient || "", shadow: item.shadow || ""
    };
    if (item.opacity !== undefined) base.opacity = item.opacity;
    if (item.strokeWidth) { base.strokeWidth = item.strokeWidth; base.strokeColor = item.strokeColor; }
    if (item.type === "path") { base.path = JSON.stringify(item.path); if (item.fillNone) base.fillNone = true; }
    if (item.type === "image") { base.src = item.src; base.fit = item.fit; }
    if (item.type === "text") {
        Object.assign(base, {
            text: item.text, fontFamily: item.font || "Arial", fontSize: String(item.size), fontWeight: item.weight || "400",
            italic: !!item.italic, letterSpacing: String(item.spacing || 0), textAlign: item.align || "center", lineHeight: item.lh || ""
        });
    }
    return base;
}

// Miniatura REAL do modelo (desenhada a partir dos mesmos dados que o editor usa).
function libraryPreviewSVG(template) {
    const W = template.size[0], H2 = template.size[1];
    let defs = "", body = "", n = 0;
    template.items.forEach(function(item) {
        n++;
        let fill = item.color;
        const gradient = item.gradient ? parseGradient({ dataset: { type: item.type, gradient: item.gradient, strokeWidth: item.strokeWidth || "" } }) : null;
        if (gradient && !item.fillNone) {
            const id = "pg" + template.id + n;
            defs += gradientMarkup(gradient, id, item.w, item.h, item.x, item.y, "");
            fill = "url(#" + id + ")";
        }
        let open = "", close = "";
        if (item.shadow) {
            const s = JSON.parse(item.shadow), id = "ps" + template.id + n;
            defs += shadowFilterSVG(s, id, W, H2).replace(/^<defs>|<\/defs>$/g, "");
            open += '<g filter="url(#' + id + ')">'; close = "</g>" + close;
        }
        if (item.opacity !== undefined) { open += '<g opacity="' + item.opacity + '">'; close = "</g>" + close; }
        if (item.rot) { open += '<g transform="rotate(' + item.rot + " " + item.x + " " + item.y + ')">'; close = "</g>" + close; }
        let el = "";
        if (item.type === "rectangle") el = '<rect x="' + (item.x - item.w / 2) + '" y="' + (item.y - item.h / 2) + '" width="' + item.w + '" height="' + item.h + '" fill="' + fill + '"/>';
        if (item.type === "circle") {
            el = item.strokeWidth
                ? '<ellipse cx="' + item.x + '" cy="' + item.y + '" rx="' + (item.w - item.strokeWidth) / 2 + '" ry="' + (item.h - item.strokeWidth) / 2 + '" fill="none" stroke="' + item.strokeColor + '" stroke-width="' + item.strokeWidth + '"/>'
                : '<ellipse cx="' + item.x + '" cy="' + item.y + '" rx="' + item.w / 2 + '" ry="' + item.h / 2 + '" fill="' + fill + '"/>';
        }
        if (item.type === "hexagon") {
            const l = item.x - item.w / 2, t = item.y - item.h / 2;
            el = '<polygon points="' + [[.25, 0], [.75, 0], [1, .5], [.75, 1], [.25, 1], [0, .5]].map(function(p) { return (l + p[0] * item.w) + "," + (t + p[1] * item.h); }).join(" ") + '" fill="' + fill + '"/>';
        }
        if (item.type === "path") {
            const d = pathToD(item.path, item.w, item.h, item.x - item.w / 2, item.y - item.h / 2);
            el = item.fillNone
                ? '<path d="' + d + '" fill="none" stroke="' + item.strokeColor + '" stroke-width="' + (item.strokeWidth || 1) + '" stroke-linejoin="round" stroke-linecap="round"/>'
                : '<path d="' + d + '" fill="' + fill + '" fill-rule="evenodd"' + (item.strokeWidth ? ' stroke="' + item.strokeColor + '" stroke-width="' + item.strokeWidth + '"' : "") + "/>";
        }
        if (item.type === "text") {
            const lines = item.text.split("\n"), lh = Number(item.lh) || 1.2, size = item.size, align = item.align || "center";
            const x = align === "left" ? item.x - item.w / 2 + 5 : align === "right" ? item.x + item.w / 2 - 5 : item.x;
            const anchor = align === "left" ? "start" : align === "right" ? "end" : "middle";
            const total = lines.length * size * lh;
            lines.forEach(function(ln, k) {
                const y = item.y - total / 2 + (k + 0.5) * size * lh;
                el += '<text x="' + x + '" y="' + y + '" text-anchor="' + anchor + '" dominant-baseline="central" fill="' + item.color + '" font-family="' + (item.font || "Arial") + '" font-size="' + size + '" font-weight="' + (item.weight || "400") + '"' + (item.italic ? ' font-style="italic"' : "") + (item.spacing ? ' letter-spacing="' + item.spacing + '"' : "") + ">" + String(ln).replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</text>";
            });
        }
        body += open + el + close;
    });
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + " " + H2 + '" preserveAspectRatio="xMidYMid meet"><defs>' + defs + '</defs><rect width="' + W + '" height="' + H2 + '" fill="' + template.bg + '"/>' + body + "</svg>";
}

async function useLibraryTemplate(templateId) {
    const template = LIBRARY_TEMPLATES.find(function(entry) { return entry.id === templateId; });
    if (!template) return;
    const confirmed = await studioConfirm({
        title: "Usar modelo",
        message: "Abrir este modelo vai substituir os elementos atuais da prancheta. Deseja continuar?",
        confirmText: "Usar modelo"
    });
    if (!confirmed) return;
    applyLibraryTemplate(template);
}

// Aplica um modelo (da biblioteca ou gerado pela Studio Intelligence) à prancheta. A confirmação é feita por quem chama.
function applyLibraryTemplate(template, notice) {
    setCurrentProject(null);
    resetPagesAndFolders();
    getOrderedShapes().forEach(function(shape) { shape.remove(); });
    selectShape(null);
    selectedText = false;
    logoPreview.textContent = "";
    logoPreview.style.display = "none";
    ["position", "top", "left", "right", "margin"].forEach(function(property) { logoPreview.style[property] = ""; });
    setArtboardSize(template.size[0], template.size[1], false);
    artboardPreset.value = template.size[0] === template.size[1] ? "square" : (template.size[0] > template.size[1] ? "landscape" : "portrait");
    customArtboard.hidden = true;
    transparentBackground.checked = false;
    canvasBackground.value = template.bg;
    applyBackground();

    template.items.forEach(function(item, index) { createShape(libraryItemToShape(item, index + 2)); });

    logoName.value = template.title;
    normalizeLayers();
    renderLayers();
    selectShape(null);
    resetHistory();
    savedSnapshot = null;
    openStudioEditor();
    showNotification(notice || "Modelo carregado! Todos os elementos podem ser editados.");
}

function renderLibraryTemplateCards() {
    const grid = document.getElementById("modelsGrid");
    if (!grid) return;
    LIBRARY_TEMPLATES.forEach(function(template) {
        const card = document.createElement("article");
        card.className = "model-card model-card-lib";
        card.dataset.category = template.category;
        card.dataset.search = template.search;
        const art = document.createElement("div");
        art.className = "model-art model-art-lib";
        art.innerHTML = libraryPreviewSVG(template);
        const info = document.createElement("div");
        info.className = "model-card-info";
        const label = document.createElement("div");
        const title = document.createElement("strong");
        title.textContent = template.title;
        const meta = document.createElement("span");
        meta.textContent = template.label;
        label.appendChild(title);
        label.appendChild(meta);
        const button = document.createElement("button");
        button.type = "button";
        button.className = "model-use";
        button.dataset.useLibrary = template.id;
        button.textContent = "Usar modelo →";
        button.addEventListener("click", function() { useLibraryTemplate(template.id); });
        info.appendChild(label);
        info.appendChild(button);
        card.appendChild(art);
        card.appendChild(info);
        grid.appendChild(card);
    });
    updateModelsGallery();
}
renderLibraryTemplateCards();

// ----- Ícones vetoriais (caminhos editáveis) -----
function polyNodes(points) {
    return { closed: true, nodes: points.map(function(p) { return { x: p[0], y: p[1] }; }) };
}
function mapNodes(path, fn) {
    return { closed: path.closed, nodes: path.nodes.map(function(n) {
        const p = fn(n.x, n.y);
        const copy = { x: p[0], y: p[1] };
        if (n.i) copy.i = fn(n.x + n.i[0], n.y + n.i[1]).map(function(v, k) { return v - p[k]; });
        if (n.o) copy.o = fn(n.x + n.o[0], n.y + n.o[1]).map(function(v, k) { return v - p[k]; });
        if (n.smooth) copy.smooth = true;
        return copy;
    }) };
}
function starPoints(count, outer, inner) {
    const points = [];
    for (let k = 0; k < count * 2; k++) {
        const radius = k % 2 === 0 ? outer : inner;
        const angle = -Math.PI / 2 + k * Math.PI / count;
        points.push([0.5 + radius * Math.cos(angle), 0.5 + radius * Math.sin(angle)]);
    }
    return points;
}
function buildIcons() {
    const arrowRight = polyNodes([[0, .35], [.6, .35], [.6, .1], [1, .5], [.6, .9], [.6, .65], [0, .65]]);
    const plus = polyNodes([[.35, 0], [.65, 0], [.65, .35], [1, .35], [1, .65], [.65, .65], [.65, 1], [.35, 1], [.35, .65], [0, .65], [0, .35], [.35, .35]]);
    const drop = { closed: true, nodes: [
        { x: .5, y: 0, i: [-.3, .3], o: [.3, .3], smooth: false },
        { x: .95, y: .65, i: [0, -.2], o: [0, .2], smooth: true },
        { x: .5, y: 1, i: [.25, 0], o: [-.25, 0], smooth: true },
        { x: .05, y: .65, i: [0, .2], o: [0, -.2], smooth: true }
    ] };
    return [
        { id: "seta-direita", label: "Seta →", cat: "setas", path: arrowRight },
        { id: "seta-esquerda", label: "Seta ←", cat: "setas", path: mapNodes(arrowRight, function(x, y) { return [1 - x, y]; }) },
        { id: "seta-cima", label: "Seta ↑", cat: "setas", path: mapNodes(arrowRight, function(x, y) { return [y, 1 - x]; }) },
        { id: "seta-baixo", label: "Seta ↓", cat: "setas", path: mapNodes(arrowRight, function(x, y) { return [y, x]; }) },
        { id: "chevron", label: "Chevron", cat: "setas", path: polyNodes([[.15, 0], [.85, .5], [.15, 1], [0, .85], [.55, .5], [0, .15]]) },
        { id: "estrela", label: "Estrela", cat: "simbolos", path: polyNodes(starPoints(5, .5, .2)) },
        { id: "brilho", label: "Brilho", cat: "simbolos", path: polyNodes([[.5, 0], [.62, .38], [1, .5], [.62, .62], [.5, 1], [.38, .62], [0, .5], [.38, .38]]) },
        { id: "selo", label: "Selo", cat: "simbolos", path: polyNodes(starPoints(12, .5, .42)) },
        { id: "raio", label: "Raio", cat: "simbolos", path: polyNodes([[.6, 0], [.15, .55], [.45, .55], [.35, 1], [.85, .4], [.55, .4]]) },
        { id: "check", label: "Check", cat: "simbolos", path: polyNodes([[0, .55], [.14, .41], [.38, .65], [.86, .1], [1, .24], [.38, .93]]) },
        { id: "mais", label: "Mais", cat: "simbolos", path: plus },
        { id: "fechar", label: "Fechar ×", cat: "simbolos", path: mapNodes(plus, function(x, y) { const dx = x - .5, dy = y - .5, c = Math.SQRT1_2; return [.5 + (dx * c - dy * c), .5 + (dx * c + dy * c)]; }) },
        { id: "coracao", label: "Coração", cat: "simbolos", path: PATH_PRESETS.heart },
        { id: "gota", label: "Gota", cat: "simbolos", path: drop },
        { id: "balao", label: "Balão", cat: "comunicacao", path: polyNodes([[.1, 0], [.9, 0], [1, .1], [1, .6], [.9, .7], [.45, .7], [.2, 1], [.25, .7], [.1, .7], [0, .6], [0, .1]]) },
        { id: "marcador", label: "Local", cat: "comunicacao", path: mapNodes(drop, function(x, y) { return [x, 1 - y]; }) },
        { id: "play", label: "Play", cat: "comunicacao", path: polyNodes([[0, 0], [1, .5], [0, 1]]) },
        { id: "bandeira", label: "Bandeira", cat: "comunicacao", path: polyNodes([[0, 0], [1, 0], [.75, .3], [1, .6], [.15, .6], [.15, 1], [0, 1]]) },
        { id: "casa", label: "Casa", cat: "negocios", path: polyNodes([[.5, 0], [1, .45], [.85, .45], [.85, 1], [.6, 1], [.6, .65], [.4, .65], [.4, 1], [.15, 1], [.15, .45], [0, .45]]) },
        { id: "escudo", label: "Escudo", cat: "negocios", path: polyNodes([[.5, 0], [1, .15], [1, .55], [.5, 1], [0, .55], [0, .15]]) },
        { id: "coroa", label: "Coroa", cat: "negocios", path: polyNodes([[0, .3], [.25, .55], [.5, 0], [.75, .55], [1, .3], [.9, 1], [.1, 1]]) },
        { id: "gema", label: "Gema", cat: "negocios", path: polyNodes([[.2, 0], [.8, 0], [1, .35], [.5, 1], [0, .35]]) },
        { id: "etiqueta", label: "Etiqueta", cat: "negocios", path: polyNodes([[0, 0], [.65, 0], [1, .5], [.65, 1], [0, 1]]) }
    ];
}
const LIBRARY_ICONS = buildIcons();
const ICON_CATEGORIES = { todos: "Todos", setas: "Setas", simbolos: "Símbolos", comunicacao: "Comunicação", negocios: "Negócios" };

function addLibraryIcon(iconId) {
    const icon = LIBRARY_ICONS.find(function(entry) { return entry.id === iconId; });
    if (!icon) return null;
    const size = 140;
    const centerX = canvas.clientWidth / 2, centerY = canvas.clientHeight / 2;
    return createPathShapeFromPixels({
        closed: true,
        nodes: icon.path.nodes.map(function(node) {
            return {
                x: centerX - size / 2 + node.x * size,
                y: centerY - size / 2 + node.y * size,
                i: node.i ? [node.i[0] * size, node.i[1] * size] : null,
                o: node.o ? [node.o[0] * size, node.o[1] * size] : null,
                smooth: Boolean(node.smooth)
            };
        })
    }, { color: logoColor.value, fillNone: false, strokeWidth: 0, strokeColor: "#000000" });
}

// ----- Paletas -----
const LIBRARY_PALETTES = [
    { name: "Neon Studio", cat: "vibrantes", colors: ["#0b0d14", "#6633ff", "#32baff", "#ff4d8d", "#ffe066"] },
    { name: "Pôr do sol", cat: "vibrantes", colors: ["#ff6b35", "#f7c59f", "#efefd0", "#004e89", "#1a659e"] },
    { name: "Tropical", cat: "vibrantes", colors: ["#00a896", "#02c39a", "#f0f3bd", "#ff7f50", "#05668d"] },
    { name: "Pastel doce", cat: "suaves", colors: ["#ffd6e0", "#ffefcf", "#c1fba4", "#7bf1a8", "#a0c4ff"] },
    { name: "Algodão", cat: "suaves", colors: ["#fde2e4", "#fad2e1", "#e2ece9", "#bee1e6", "#cddafd"] },
    { name: "Meia-noite", cat: "escuras", colors: ["#0b0d14", "#111522", "#252a3a", "#32baff", "#6633ff"] },
    { name: "Carvão e ouro", cat: "escuras", colors: ["#1c1c1c", "#2e2e2e", "#b89b70", "#d9c3a0", "#f5efe6"] },
    { name: "Terra", cat: "naturais", colors: ["#3b2f2f", "#8b7658", "#b89b70", "#d9d1c2", "#f1eee6"] },
    { name: "Floresta", cat: "naturais", colors: ["#1b4332", "#2d6a4f", "#52b788", "#b7e4c7", "#f1faee"] },
    { name: "Confiança", cat: "corporativas", colors: ["#0a2540", "#1f5fbf", "#4f8ef7", "#d6e4ff", "#f6f9fc"] },
    { name: "Executivo", cat: "corporativas", colors: ["#1f2937", "#4b5563", "#9ca3af", "#e5e7eb", "#f9fafb"] }
];
const PALETTE_CATEGORIES = { todas: "Todas", vibrantes: "Vibrantes", suaves: "Suaves", escuras: "Escuras", naturais: "Naturais", corporativas: "Corporativas" };

// Aplica uma cor da paleta: nos elementos selecionados (texto, formas, caminhos, anéis) ou, sem seleção, no fundo.
// Em elementos com degradê, clique troca a cor 1 e Shift+clique troca a cor 2.
function applyPaletteColor(color, secondary) {
    const targets = getSelectedShapes().filter(function(shape) { return shape.dataset.type !== "image"; });
    if (!getSelectedShapes().length) {
        transparentBackground.checked = false;
        canvasBackground.value = color;
        applyBackground();
        scheduleHistory();
        showNotification("Cor aplicada ao fundo da prancheta.");
        return "background";
    }
    if (!targets.length) {
        showNotification("Imagens não têm cor de preenchimento.");
        return "none";
    }
    const previous = selectedShape;
    targets.forEach(function(shape) {
        const gradient = parseGradient(shape);
        if (gradient) {
            shape.dataset.gradient = gradientWithEnd(gradient, secondary, color);
            applyEffects(shape);
        } else if (shape.dataset.type === "text") {
            shape.dataset.color = color;
            shape.style.color = color;
        } else {
            selectedShape = shape;
            applyColor(color);
        }
    });
    selectedShape = previous;
    updateCommonPanel();
    updatePathPanel();
    if (previous && previous.dataset.type === "text") updateTextProperties();
    renderLayers();
    scheduleHistory();
    return "shapes";
}

function insertPaletteSwatches(palette) {
    const size = 90, gap = 16;
    const total = palette.colors.length * size + (palette.colors.length - 1) * gap;
    const startX = canvas.clientWidth / 2 - total / 2 + size / 2;
    const centerY = canvas.clientHeight / 2;
    let layer = getOrderedShapes().length + 2;
    let last = null;
    palette.colors.forEach(function(color, index) {
        last = createShape({ type: "circle", color: color, width: size + "px", height: size + "px", left: (startX + index * (size + gap)) + "px", top: centerY + "px", rotation: "0", layer: layer++ });
    });
    normalizeLayers();
    renderLayers();
    selectShape(last);
    recordHistory();
    showNotification("Paleta \"" + palette.name + "\" inserida: cada cor é um círculo editável.");
}

// ----- Painel "Biblioteca" na barra de ferramentas -----
const railLibraryButton = document.getElementById("railLibraryButton");
const libraryFlyout = document.getElementById("libraryFlyout");
const libraryState = { tab: "icons", iconCategory: "todos", paletteCategory: "todas", query: "" };

function renderLibraryPanel() {
    const content = document.getElementById("libraryContent");
    const query = libraryState.query.trim().toLocaleLowerCase("pt-BR");
    content.innerHTML = "";
    document.querySelectorAll("[data-library-tab]").forEach(function(tab) {
        tab.classList.toggle("active", tab.dataset.libraryTab === libraryState.tab);
    });
    const chips = document.getElementById("libraryChips");
    chips.innerHTML = "";
    document.getElementById("librarySearch").hidden = libraryState.tab === "assistant" || libraryState.tab === "colors";
    if (libraryState.tab === "assistant") { renderAssistantPanel(content); return; }
    if (libraryState.tab === "colors") { renderColorsPanel(content); return; }
    document.getElementById("librarySearch").hidden = false;
    const categories = libraryState.tab === "icons" ? ICON_CATEGORIES : PALETTE_CATEGORIES;
    const current = libraryState.tab === "icons" ? libraryState.iconCategory : libraryState.paletteCategory;
    Object.keys(categories).forEach(function(key) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "library-chip" + (key === current ? " active" : "");
        chip.textContent = categories[key];
        chip.dataset.chip = key;
        chip.addEventListener("click", function() {
            if (libraryState.tab === "icons") libraryState.iconCategory = key; else libraryState.paletteCategory = key;
            renderLibraryPanel();
        });
        chips.appendChild(chip);
    });

    if (libraryState.tab === "icons") {
        const grid = document.createElement("div");
        grid.className = "library-icons";
        LIBRARY_ICONS.filter(function(icon) {
            return (libraryState.iconCategory === "todos" || icon.cat === libraryState.iconCategory) &&
                (!query || icon.label.toLocaleLowerCase("pt-BR").includes(query));
        }).forEach(function(icon) {
            const button = document.createElement("button");
            button.type = "button";
            button.title = icon.label + " — clique para adicionar";
            button.dataset.icon = icon.id;
            button.innerHTML = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="' + pathToD(icon.path, 24, 24, 4, 4) + '" fill="currentColor"/></svg><span>' + escapeXML(icon.label) + "</span>";
            button.addEventListener("click", function() { addLibraryIcon(icon.id); });
            grid.appendChild(button);
        });
        if (!grid.children.length) grid.textContent = "Nenhum ícone encontrado.";
        content.appendChild(grid);
    } else {
        const list = document.createElement("div");
        list.className = "library-palettes";
        LIBRARY_PALETTES.filter(function(palette) {
            return (libraryState.paletteCategory === "todas" || palette.cat === libraryState.paletteCategory) &&
                (!query || palette.name.toLocaleLowerCase("pt-BR").includes(query));
        }).forEach(function(palette) {
            const row = document.createElement("div");
            row.className = "library-palette";
            row.dataset.palette = palette.name;
            const name = document.createElement("span");
            name.textContent = palette.name;
            const swatches = document.createElement("div");
            palette.colors.forEach(function(color) {
                const swatch = document.createElement("button");
                swatch.type = "button";
                swatch.className = "library-swatch";
                swatch.style.background = color;
                swatch.dataset.color = color;
                swatch.title = color + " — clique para aplicar (Shift: 2ª cor do degradê)";
                swatch.addEventListener("click", function(event) { applyPaletteColor(color, event.shiftKey); });
                swatches.appendChild(swatch);
            });
            const insert = document.createElement("button");
            insert.type = "button";
            insert.className = "library-insert";
            insert.textContent = "＋";
            insert.title = "Inserir as 5 cores na prancheta";
            insert.addEventListener("click", function() { insertPaletteSwatches(palette); });
            row.appendChild(name);
            row.appendChild(swatches);
            row.appendChild(insert);
            list.appendChild(row);
        });
        if (!list.children.length) list.textContent = "Nenhuma paleta encontrada.";
        content.appendChild(list);
    }
}

railLibraryButton.addEventListener("click", function(event) {
    event.stopPropagation();
    libraryFlyout.hidden = !libraryFlyout.hidden;
    railLibraryButton.classList.toggle("active", !libraryFlyout.hidden);
    if (!libraryFlyout.hidden) renderLibraryPanel();
});
document.querySelectorAll("[data-library-tab]").forEach(function(tab) {
    tab.addEventListener("click", function() { libraryState.tab = tab.dataset.libraryTab; renderLibraryPanel(); });
});
document.getElementById("librarySearch").addEventListener("input", function(event) {
    libraryState.query = event.target.value;
    renderLibraryPanel();
});
document.addEventListener("click", function(event) {
    if (event.target && event.target.closest && event.target.closest(".studio-dialog, .studio-dialog-backdrop")) return; // diálogos abertos pela própria biblioteca não a fecham
    if (!libraryFlyout.hidden && event.composedPath().indexOf(libraryFlyout) === -1 && event.composedPath().indexOf(railLibraryButton) === -1) {
        libraryFlyout.hidden = true;
        railLibraryButton.classList.remove("active");
    }
});

// ==========================================
// ASSISTENTE DE DESIGN (100% LOCAL)
// ==========================================
// Estrutura extensível: um "provedor" declara o que sabe fazer. O provedor "local" abaixo funciona só com
// regras (teoria das cores e contraste WCAG), sem rede, sem chave de API e sem enviar nada para fora.
// Provedores que precisem de rede NÃO são aceitos nesta versão (privacidade: os arquivos ficam no computador).
const ASSISTANT_PROVIDERS = {};

function registerAssistantProvider(provider) {
    if (!provider || typeof provider.id !== "string" || !provider.id) throw new Error("Provedor inválido: falta o id.");
    if (provider.requiresNetwork) throw new Error("Provedores que usam a internet não são permitidos nesta versão.");
    if (typeof provider.suggestPalette !== "function" || typeof provider.checkContrast !== "function") throw new Error("Provedor inválido: faltam funções.");
    ASSISTANT_PROVIDERS[provider.id] = provider;
    return provider;
}

function hexToHsl(hex) {
    const rgb = hexToRgb(hex).map(function(v) { return v / 255; });
    const max = Math.max.apply(null, rgb), min = Math.min.apply(null, rgb);
    const l = (max + min) / 2;
    let h = 0, s = 0;
    if (max !== min) {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        if (max === rgb[0]) h = (rgb[1] - rgb[2]) / d + (rgb[1] < rgb[2] ? 6 : 0);
        else if (max === rgb[1]) h = (rgb[2] - rgb[0]) / d + 2;
        else h = (rgb[0] - rgb[1]) / d + 4;
        h *= 60;
    }
    return [h, s, l];
}

function hslToHex(h, s, l) {
    h = ((h % 360) + 360) % 360;
    s = Math.max(0, Math.min(1, s));
    l = Math.max(0, Math.min(1, l));
    const k = function(n) { return (n + h / 30) % 12; };
    const a = s * Math.min(l, 1 - l);
    const f = function(n) { return l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); };
    return "#" + [f(0), f(8), f(4)].map(function(v) { return Math.round(v * 255).toString(16).padStart(2, "0"); }).join("");
}

function relativeLuminance(hex) {
    const channel = function(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const rgb = hexToRgb(hex);
    return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
}

function contrastRatio(foreground, background) {
    const a = relativeLuminance(foreground), b = relativeLuminance(background);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const HARMONIES = {
    complementar: { label: "Complementar", hues: [0, 180, 0, 180] , lights: [0, 0, 0.18, -0.18] },
    analoga: { label: "Análoga", hues: [-30, 30, -60, 60], lights: [0, 0, 0, 0] },
    triade: { label: "Tríade", hues: [120, 240, 120, 240], lights: [0, 0, 0.18, -0.18] },
    dividida: { label: "Complementar dividida", hues: [150, 210, 150, 210], lights: [0, 0, 0.18, -0.18] },
    monocromatica: { label: "Monocromática", hues: [0, 0, 0, 0], lights: [-0.3, -0.15, 0.15, 0.3] }
};

registerAssistantProvider({
    id: "local",
    name: "Regras locais (sem internet)",
    requiresNetwork: false,
    harmonies: HARMONIES,
    // Devolve 5 cores: a base + 4 derivadas pela harmonia escolhida.
    suggestPalette: function(baseHex, harmony) {
        const rule = HARMONIES[harmony] || HARMONIES.complementar;
        const hsl = hexToHsl(baseHex);
        const colors = [baseHex.toLowerCase()];
        rule.hues.forEach(function(offset, index) {
            const lightness = Math.max(0.08, Math.min(0.92, hsl[2] + rule.lights[index]));
            const saturation = hsl[1] < 0.05 ? hsl[1] : Math.max(0.25, hsl[1]);
            colors.push(hslToHex(hsl[0] + offset, saturation, lightness));
        });
        return colors;
    },
    // Avalia o contraste (WCAG) e, se for baixo, sugere uma cor de texto parecida que passe em AA (4,5:1).
    checkContrast: function(foreground, background) {
        const ratio = contrastRatio(foreground, background);
        const level = ratio >= 7 ? "AAA" : ratio >= 4.5 ? "AA" : ratio >= 3 ? "AA (texto grande)" : "reprovado";
        let suggestion = null;
        if (ratio < 4.5) {
            const hsl = hexToHsl(foreground);
            const darker = relativeLuminance(background) > 0.18;
            for (let step = 1; step <= 100; step++) {
                const lightness = darker ? hsl[2] - step * 0.01 : hsl[2] + step * 0.01;
                if (lightness < 0 || lightness > 1) break;
                const candidate = hslToHex(hsl[0], hsl[1], lightness);
                if (contrastRatio(candidate, background) >= 4.5) { suggestion = candidate; break; }
            }
            if (!suggestion) suggestion = contrastRatio("#000000", background) >= contrastRatio("#ffffff", background) ? "#000000" : "#ffffff";
        }
        return { ratio: Math.round(ratio * 100) / 100, level: level, passes: ratio >= 4.5, suggestion: suggestion };
    }
});

function getAssistant() { return ASSISTANT_PROVIDERS.local; }

// Cor de fundo ESTIMADA atrás de um texto: o elemento preenchido mais alto que cobre o centro do texto
// (degradê = média das duas cores); sem nenhum, a cor da prancheta (transparente conta como branco).
function estimateBackgroundBehind(textShape) {
    const cx = parseFloat(textShape.style.left), cy = parseFloat(textShape.style.top);
    const ordered = getOrderedShapes();
    const index = ordered.indexOf(textShape);
    for (let i = index - 1; i >= 0; i--) {
        const s = ordered[i];
        if (["rectangle", "square", "circle", "hexagon", "path"].indexOf(s.dataset.type) === -1) continue;
        if (s.dataset.fillNone === "true" || Number(s.dataset.strokeWidth) > 0) continue;
        const x = parseFloat(s.style.left), y = parseFloat(s.style.top), w = s.offsetWidth, h = s.offsetHeight;
        if (Math.abs(cx - x) > w / 2 || Math.abs(cy - y) > h / 2) continue;
        if (Number(s.dataset.opacity) < 0.5) continue;
        const g = parseGradient(s);
        if (g) {
            const a = hexToRgb(g.c1), b = hexToRgb(g.c2);
            return "#" + a.map(function(v, k) { return Math.round((v + b[k]) / 2).toString(16).padStart(2, "0"); }).join("");
        }
        if (HEX_COLOR.test(s.dataset.color || "")) return s.dataset.color;
    }
    return transparentBackground.checked ? "#ffffff" : canvasBackground.value;
}

const assistantState = { base: "#6633ff", harmony: "complementar" };

function renderAssistantPanel(content) {
    const assistant = getAssistant();
    const selected = selectedShape && !extraSelection.size ? selectedShape : null;
    if (selected && HEX_COLOR.test(selected.dataset.color || "") && selected.dataset.type !== "image" && !assistantState.touched) {
        assistantState.base = selected.dataset.color;
    }
    const wrap = document.createElement("div");
    wrap.className = "assistant-panel";
    const harmonyOptions = Object.keys(HARMONIES).map(function(key) {
        return '<option value="' + key + '"' + (key === assistantState.harmony ? " selected" : "") + ">" + HARMONIES[key].label + "</option>";
    }).join("");
    wrap.innerHTML =
        "<strong>Sugestão de paleta</strong>" +
        '<label for="assistantBase">Cor base</label><input type="color" id="assistantBase" value="' + assistantState.base + '">' +
        '<label for="assistantHarmony">Harmonia</label><select id="assistantHarmony">' + harmonyOptions + "</select>" +
        '<div class="library-palette" id="assistantPalette"><div></div><button type="button" class="library-insert" id="assistantInsert" title="Inserir as 5 cores na prancheta">＋</button></div>' +
        "<strong>Verificar contraste do texto</strong>" +
        '<div id="assistantContrast" class="assistant-result"></div>' +
        '<p class="library-hint">Funciona offline, só com regras de cor (' + escapeXML(assistant.name) + "). Nada sai do seu computador.</p>";
    content.appendChild(wrap);

    const paletteBox = wrap.querySelector("#assistantPalette > div");
    const draw = function() {
        const colors = assistant.suggestPalette(assistantState.base, assistantState.harmony);
        paletteBox.innerHTML = "";
        colors.forEach(function(color) {
            const swatch = document.createElement("button");
            swatch.type = "button";
            swatch.className = "library-swatch";
            swatch.style.background = color;
            swatch.dataset.color = color;
            swatch.title = color + " — clique para aplicar";
            swatch.addEventListener("click", function(event) { applyPaletteColor(color, event.shiftKey); });
            paletteBox.appendChild(swatch);
        });
        wrap.querySelector("#assistantInsert").onclick = function() {
            insertPaletteSwatches({ name: "Sugestão " + HARMONIES[assistantState.harmony].label, colors: colors });
        };
    };
    wrap.querySelector("#assistantBase").addEventListener("input", function(event) { assistantState.base = event.target.value; assistantState.touched = true; draw(); });
    wrap.querySelector("#assistantHarmony").addEventListener("change", function(event) { assistantState.harmony = event.target.value; draw(); });
    draw();

    const result = wrap.querySelector("#assistantContrast");
    if (!selected || selected.dataset.type !== "text" || !HEX_COLOR.test(selected.dataset.color || "")) {
        result.textContent = "Selecione um texto para verificar o contraste com o fundo.";
        return;
    }
    const background = estimateBackgroundBehind(selected);
    const check = assistant.checkContrast(selected.dataset.color, background);
    const sample = '<span class="assistant-chip" style="background:' + background + ";color:" + selected.dataset.color + '">Aa</span>';
    result.innerHTML = sample + "<span>Contraste <b>" + String(check.ratio).replace(".", ",") + ":1</b> — " + check.level + "<br><small>Fundo estimado: " + background + "</small></span>";
    if (check.suggestion) {
        const fix = document.createElement("button");
        fix.type = "button";
        fix.id = "assistantFix";
        fix.textContent = "Usar " + check.suggestion + " (passa em AA)";
        fix.addEventListener("click", function() { applyPaletteColor(check.suggestion, false); renderLibraryPanel(); });
        result.appendChild(fix);
    }
}

// ==========================================
// PRODUTIVIDADE (Etapa 18): copiar/colar, menu de contexto, zoom na roda, Espaço, camadas, grade
// ==========================================
let studioClipboard = null;   // { items: [{ item, group }], pastes }
let styleClipboard = null;    // estilo copiado (Ctrl+Alt+C)

function selectionInOrder() { return getOrderedShapes().filter(isInSelection); }

function setExtraSelection(list) {
    if (!list.length) { selectShape(null); return; }
    selectShape(list[list.length - 1]);
    list.slice(0, -1).forEach(function(shape) { extraSelection.add(shape); shape.classList.add("selected"); });
    refreshSelectionUI();
}

function copySelection(silent) {
    const list = selectionInOrder();
    if (!list.length) return false;
    studioClipboard = {
        pastes: 0,
        items: list.map(function(shape) { return { item: shapeToItem(shape, 0), group: shape.dataset.group || "" }; })
    };
    if (!silent) showNotification(list.length === 1 ? "Elemento copiado." : list.length + " elementos copiados.");
    return true;
}

function pasteClipboard() {
    if (!studioClipboard || !studioClipboard.items.length) { showNotification("Nada copiado ainda."); return; }
    studioClipboard.pastes++;
    const offset = 22 * studioClipboard.pastes;
    const groupMap = {};
    const created = studioClipboard.items.map(function(entry) {
        const item = Object.assign({}, entry.item, {
            left: (parseFloat(entry.item.left) + offset) + "px",
            top: (parseFloat(entry.item.top) + offset) + "px",
            layer: getOrderedShapes().length + 2
        });
        const shape = createShape(item);
        if (entry.group) {
            if (!groupMap[entry.group]) groupMap[entry.group] = newGroupId();
            shape.dataset.group = groupMap[entry.group];
        }
        return shape;
    });
    normalizeLayers();
    setExtraSelection(created);
    recordHistory();
    showNotification(created.length === 1 ? "Elemento colado." : created.length + " elementos colados.");
}

function cutSelection() {
    if (!copySelection(true)) return;
    const removable = selectionInOrder().filter(function(shape) { return !isLocked(shape); });
    if (!removable.length) { showNotification("Elemento travado: copiado, mas não recortado."); return; }
    deleteSelection();
    showNotification("Recortado. Cole com Ctrl+V.");
}

// ----- copiar / colar estilo -----
function currentStyleOf(shape) {
    return {
        type: shape.dataset.type,
        color: shape.dataset.color || "",
        gradient: shape.dataset.gradient || "",
        shadow: shape.dataset.shadow || "",
        opacity: shape.dataset.opacity || "",
        text: shape.dataset.type === "text" ? {
            fontFamily: shape.dataset.fontFamily || shape.style.fontFamily, fontSize: shape.dataset.fontSize || shape.style.fontSize,
            fontWeight: shape.dataset.fontWeight || shape.style.fontWeight, italic: shape.dataset.italic,
            letterSpacing: shape.dataset.letterSpacing, lineHeight: shape.dataset.lineHeight, textAlign: shape.dataset.textAlign,
            extras: captureTextStyle(shape)
        } : null
    };
}

function copyStyle() {
    if (!selectedShape) { showNotification("Selecione um elemento para copiar o estilo."); return; }
    styleClipboard = currentStyleOf(selectedShape);
    showNotification("Estilo copiado (Ctrl+Alt+V cola em outro elemento).");
}

function pasteStyle() {
    if (!styleClipboard) { showNotification("Copie um estilo primeiro (Ctrl+Alt+C)."); return; }
    const targets = selectionInOrder().filter(function(shape) { return !isLocked(shape) && shape.dataset.type !== "image"; });
    if (!targets.length) { showNotification("Selecione o elemento que receberá o estilo."); return; }
    const previous = selectedShape;
    targets.forEach(function(shape) {
        if (styleClipboard.color) {
            if (shape.dataset.type === "text") { shape.dataset.color = styleClipboard.color; shape.style.color = styleClipboard.color; }
            else if (!(shape.dataset.gradient && supportsGradient(shape))) { selectedShape = shape; applyColor(styleClipboard.color); }
        }
        if (styleClipboard.gradient && supportsGradient(shape)) shape.dataset.gradient = styleClipboard.gradient; else delete shape.dataset.gradient;
        if (styleClipboard.shadow) shape.dataset.shadow = styleClipboard.shadow; else delete shape.dataset.shadow;
        setShapeOpacity(shape, styleClipboard.opacity ? Number(styleClipboard.opacity) * 100 : 100);
        applyEffects(shape);
        if (styleClipboard.text && shape.dataset.type === "text") {
            const t = styleClipboard.text;
            if (t.fontFamily) { shape.style.fontFamily = t.fontFamily; shape.dataset.fontFamily = t.fontFamily; }
            if (t.fontSize) { shape.style.fontSize = t.fontSize; shape.dataset.fontSize = t.fontSize; }
            if (t.fontWeight) { shape.style.fontWeight = t.fontWeight; shape.dataset.fontWeight = t.fontWeight; }
            if (t.letterSpacing !== undefined) { shape.dataset.letterSpacing = t.letterSpacing; shape.style.letterSpacing = t.letterSpacing + "px"; }
            if (t.lineHeight) { shape.dataset.lineHeight = t.lineHeight; shape.style.lineHeight = t.lineHeight; }
            if (t.textAlign) { shape.dataset.textAlign = t.textAlign; shape.style.textAlign = t.textAlign; }
            if (t.extras) {
                ["wordSpacing", "paragraphSpacing", "kerning", "textStroke", "textStrokeColor", "underline", "strike", "textTransform"].forEach(function(k) {
                    if (t.extras[k] !== undefined) shape.dataset[k] = t.extras[k]; else delete shape.dataset[k];
                });
                applyTextExtras(shape);
            }
        }
    });
    selectedShape = previous;
    refreshSelectionUI();
    updateCommonPanel();
    syncEffectsPanel();
    recordHistory();
    showNotification("Estilo colado.");
}

// ----- ordem -----
function reorderSelection(mode) {
    const ordered = getOrderedShapes();
    const chosen = ordered.filter(isInSelection);
    if (!chosen.length) return;
    let result;
    if (mode === "front") result = ordered.filter(function(s) { return !isInSelection(s); }).concat(chosen);
    else if (mode === "back") result = chosen.concat(ordered.filter(function(s) { return !isInSelection(s); }));
    else {
        result = ordered.slice();
        const step = mode === "forward" ? 1 : -1;
        const sequence = step === 1 ? chosen.slice().reverse() : chosen;
        sequence.forEach(function(shape) {
            const i = result.indexOf(shape);
            const j = i + step;
            if (j < 0 || j >= result.length || isInSelection(result[j])) return;
            result[i] = result[j];
            result[j] = shape;
        });
    }
    result.forEach(function(shape, index) { shape.dataset.layer = index + 2; shape.style.zIndex = index + 2; });
    normalizeLayers();
    updateSelectionBox();
    recordHistory();
}

// ----- ocultar / renomear -----
function setHidden(shape, hidden) {
    if (hidden) {
        shape.dataset.hidden = "true";
        shape.style.display = "none";
        if (isInSelection(shape)) {
            const rest = selectionInOrder().filter(function(s) { return s !== shape; });
            setExtraSelection(rest);
        }
    } else {
        delete shape.dataset.hidden;
        shape.style.display = "";
    }
}

function toggleHiddenSelection() {
    const list = selectionInOrder();
    if (!list.length) return;
    list.forEach(function(shape) { setHidden(shape, true); });
    renderLayers();
    recordHistory();
    showNotification("Oculto. Use o olho na lista de camadas para exibir de novo.");
}

async function renameLayer(shape) {
    const current = shape.dataset.name || "";
    const value = await studioPrompt({ title: "Renomear camada", message: "Deixe em branco para voltar ao nome padrão.", input: { label: "NOME DA CAMADA", value: current, maxLength: 60, allowEmpty: true }, confirmText: "Renomear" });
    if (value === null) return;
    const clean = value.trim().slice(0, 60);
    if (clean) shape.dataset.name = clean; else delete shape.dataset.name;
    renderLayers();
    recordHistory();
}

// ----- menu de contexto -----
const contextMenu = document.createElement("div");
contextMenu.id = "studioContextMenu";
contextMenu.setAttribute("role", "menu");
contextMenu.hidden = true;
document.body.appendChild(contextMenu);

function closeContextMenu() { contextMenu.hidden = true; contextMenu.innerHTML = ""; }

function contextEntries() {
    const sel = selectionInOrder();
    const has = sel.length > 0;
    const grouped = sel.some(function(s) { return s.dataset.group; });
    const allLocked = has && sel.every(isLocked);
    const isPath = has && sel.length === 1 && sel[0].dataset.type === "path";
    const entries = [
        ["Copiar", "Ctrl+C", has, copySelection],
        ["Recortar", "Ctrl+X", has, cutSelection],
        ["Colar", "Ctrl+V", Boolean(studioClipboard), pasteClipboard],
        ["Duplicar", "Ctrl+D", has, duplicateGroup],
        ["Duplicar com deslocamento...", "", has, duplicateWithOffset],
        null,
        ["Espelhar horizontalmente", "", has, function() { flipSelection("x"); }],
        ["Espelhar verticalmente", "", has, function() { flipSelection("y"); }],
        ["Selecionar semelhantes", "", Boolean(selectedShape), selectSimilar],
        null,
        ["Copiar estilo", "Ctrl+Alt+C", Boolean(selectedShape), copyStyle],
        ["Colar estilo", "Ctrl+Alt+V", has && Boolean(styleClipboard), pasteStyle],
        null,
        ["Trazer para a frente", "Ctrl+Shift+]", has, function() { reorderSelection("front"); }],
        ["Enviar para trás", "Ctrl+Shift+[", has, function() { reorderSelection("back"); }],
        null,
        [grouped ? "Desagrupar" : "Agrupar", "Ctrl+G", has && (grouped || sel.length > 1), function() { grouped ? ungroupSelection() : groupSelection(); }],
        [allLocked ? "Destravar" : "Travar", "", has, toggleLockOfSelection],
        ["Ocultar", "", has, toggleHiddenSelection],
        ["Renomear camada...", "", sel.length === 1, function() { renameLayer(sel[0]); }],
        ["Soltar máscara de corte", "", sel.length === 1 && Boolean(sel[0].dataset.mask), function() { releaseClippingMask(sel[0]); }],
        ["Criar pasta de camadas…", "", sel.length >= 1, createFolderFromSelection],
        ["Texto em caminho", "", sel.length === 2, createTextOnPath],
        ["Texto dentro da forma", "", sel.length === 2, createTextInShape],
        ["Converter texto em curvas", "", sel.length === 1 && sel[0].dataset.type === "text", function() { convertTextToOutlines(sel[0]); }]
    ];
    if (isPath) entries.push(["Editar nós", "Duplo clique", true, function() { editPathButton.click(); }]);
    if (isPath) entries.push(["Continuar caminho", "", !parsePath(sel[0]).closed, continueSelectedPath]);
    const boolOk = sel.length >= 2;
    entries.push(["União", "", boolOk, function() { booleanOperation("union"); }]);
    entries.push(["Subtrair", "", boolOk, function() { booleanOperation("subtract"); }]);
    entries.push(["Interseção", "", boolOk, function() { booleanOperation("intersect"); }]);
    entries.push(["Exclusão da sobreposição", "", boolOk, function() { booleanOperation("exclude"); }]);
    entries.push(["Dividir formas", "", boolOk, function() { booleanOperation("divide"); }]);
    entries.push(["Criar máscara de corte", "", sel.length === 2, createClippingMask]);
    entries.push(["Recortar pela forma de cima", "", boolOk, function() { booleanOperation("crop"); }]);
    entries.push(["Unir caminhos", "", sel.length === 2 && sel.every(function(s) { return s.dataset.type === "path"; }), joinSelectedPaths]);
    entries.push(["Converter em caminho editável", "", has, convertSelectionToPath]);
    entries.push(null, ["Excluir", "Del", has, deleteSelection]);
    return entries;
}

function openContextMenu(x, y) {
    contextMenu.innerHTML = "";
    contextEntries().forEach(function(entry) {
        if (!entry) {
            const hr = document.createElement("div");
            hr.className = "context-separator";
            contextMenu.appendChild(hr);
            return;
        }
        const button = document.createElement("button");
        button.type = "button";
        button.setAttribute("role", "menuitem");
        button.disabled = !entry[2];
        const label = document.createElement("span");
        label.textContent = entry[0];
        const key = document.createElement("kbd");
        key.textContent = entry[1];
        button.append(label, key);
        button.addEventListener("click", function() { closeContextMenu(); entry[3](); });
        contextMenu.appendChild(button);
    });
    contextMenu.hidden = false;
    const w = contextMenu.offsetWidth, h = contextMenu.offsetHeight;
    contextMenu.style.left = Math.max(4, Math.min(x, innerWidth - w - 4)) + "px";
    contextMenu.style.top = Math.max(4, Math.min(y, innerHeight - h - 4)) + "px";
    const first = contextMenu.querySelector("button:not(:disabled)");
    if (first) first.focus();
}

canvasViewport.addEventListener("contextmenu", function(event) {
    if (editorView.hidden) return;
    event.preventDefault();
    if (typeof penState !== "undefined" && penState) return;
    const target = event.target.closest(".shape");
    if (target && !isInSelection(target)) selectWithGroup(target);
    else if (!target) selectShape(null);
    openContextMenu(event.clientX, event.clientY);
});
layersList.addEventListener("contextmenu", function(event) {
    const row = event.target.closest(".layer-item");
    if (!row) return;
    event.preventDefault();
    const shape = row._shape;
    if (shape && !isInSelection(shape)) { selectWithGroup(shape); renderLayers(); }
    openContextMenu(event.clientX, event.clientY);
});
document.addEventListener("pointerdown", function(event) {
    if (!contextMenu.hidden && !contextMenu.contains(event.target)) closeContextMenu();
}, true);
window.addEventListener("blur", closeContextMenu);
canvasViewport.addEventListener("scroll", closeContextMenu);

// ----- zoom com a roda (Ctrl/⌘ + roda ou gesto de pinça) centrado no cursor -----
function zoomAt(clientX, clientY, newValue) {
    const min = Number(zoomRange.min), max = Number(zoomRange.max);
    newValue = Math.max(min, Math.min(max, Math.round(newValue)));
    const oldScale = Number(zoomRange.value) / 100;
    if (newValue === Number(zoomRange.value)) return;
    const before = canvas.getBoundingClientRect();
    const localX = (clientX - before.left) / oldScale;
    const localY = (clientY - before.top) / oldScale;
    zoomRange.value = String(newValue);
    zoomRange.dispatchEvent(new Event("input", { bubbles: true }));
    const after = canvas.getBoundingClientRect();
    const newScale = newValue / 100;
    const needX = (after.left + localX * newScale) - clientX;
    const needY = (after.top + localY * newScale) - clientY;
    const startLeft = canvasViewport.scrollLeft, startTop = canvasViewport.scrollTop;
    canvasViewport.scrollLeft += needX;
    canvasViewport.scrollTop += needY;
    // A área de trabalho pode crescer sem rolagem própria; o que faltar é compensado na rolagem da página.
    const restX = needX - (canvasViewport.scrollLeft - startLeft);
    const restY = needY - (canvasViewport.scrollTop - startTop);
    if (Math.abs(restX) > 0.5 || Math.abs(restY) > 0.5) window.scrollBy(restX, restY);
    updateSelectionBox();
}
canvasViewport.addEventListener("wheel", function(event) {
    if (!(event.ctrlKey || event.metaKey)) return;
    event.preventDefault();
    const factor = event.deltaY < 0 ? 1.1 : 1 / 1.1;
    zoomAt(event.clientX, event.clientY, Number(zoomRange.value) * factor);
}, { passive: false });

// ----- Espaço = ferramenta Mão temporária -----
let spaceHeld = false;
function isTextEditing(target) {
    if (!target || !target.tagName) return false;
    if (target.isContentEditable) return true;
    if (target.tagName === "TEXTAREA" || target.tagName === "SELECT") return true;
    if (target.tagName !== "INPUT") return false;
    return ["button", "checkbox", "radio", "range", "color", "file", "submit"].indexOf(target.type) === -1;
}
document.addEventListener("keydown", function(event) {
    if (event.code !== "Space" || editorView.hidden || document.querySelector(".studio-dialog") || isTextEditing(event.target)) return;
    if (event.target.tagName === "BUTTON") return;
    event.preventDefault();
    if (spaceHeld) return;
    spaceHeld = true;
    canvasViewport.style.cursor = "grab";
});
document.addEventListener("keyup", function(event) {
    if (event.code !== "Space") return;
    spaceHeld = false;
    if (!handPan) canvasViewport.style.cursor = currentRailTool === "hand" ? "grab" : "";
});
canvasViewport.addEventListener("pointerdown", function(event) {
    if (!spaceHeld || event.button !== 0) return;
    event.stopPropagation();
    event.preventDefault();
    handPan = { x: event.clientX, y: event.clientY, left: canvasViewport.scrollLeft, top: canvasViewport.scrollTop };
    canvasViewport.setPointerCapture(event.pointerId);
    canvasViewport.style.cursor = "grabbing";
}, true);

// ----- teclado -----
document.addEventListener("keydown", function(event) {
    if (editorView.hidden || document.querySelector(".studio-dialog") || isTextEditing(event.target)) return;
    if (typeof penState !== "undefined" && penState) return;
    if (typeof vectorEdit !== "undefined" && vectorEdit) return;
    const key = event.key.toLowerCase();
    const mod = event.ctrlKey || event.metaKey;
    if (event.key === "Escape" && !contextMenu.hidden) { closeContextMenu(); return; }
    if (event.key === "?" || (event.key === "/" && event.shiftKey)) { event.preventDefault(); showShortcutsHelp(); return; }
    if (!mod) return;
    if (event.altKey && key === "c") { event.preventDefault(); copyStyle(); return; }
    if (event.altKey && key === "v") { event.preventDefault(); pasteStyle(); return; }
    if (key === "c") { if (copySelection()) event.preventDefault(); return; }
    if (key === "x") { if (selectionInOrder().length) { event.preventDefault(); cutSelection(); } return; }
    if (key === "v") { event.preventDefault(); pasteClipboard(); return; }
    if (event.code === "BracketRight" || event.code === "BracketLeft") {
        event.preventDefault();
        reorderSelection(event.code === "BracketRight" ? (event.shiftKey ? "front" : "forward") : (event.shiftKey ? "back" : "backward"));
        return;
    }
    if (key === "0") { event.preventDefault(); zoomRange.value = "100"; zoomRange.dispatchEvent(new Event("input", { bubbles: true })); return; }
    if (key === "=" || key === "+" || key === "-") {
        event.preventDefault();
        const r = canvasViewport.getBoundingClientRect();
        zoomAt(r.left + r.width / 2, r.top + r.height / 2, Number(zoomRange.value) + (key === "-" ? -10 : 10));
    }
});

function showShortcutsHelp() {
    studioAlert({
        title: "Atalhos do teclado",
        message: [
            "Selecionar: V · Mão: segure Espaço · Bézier: P · Texto: T",
            "Copiar / Recortar / Colar: Ctrl+C / X / V",
            "Copiar / colar estilo: Ctrl+Alt+C / Ctrl+Alt+V",
            "Duplicar: Ctrl+D · Selecionar tudo: Ctrl+A",
            "Desfazer / Refazer: Ctrl+Z / Ctrl+Y",
            "Agrupar / Desagrupar: Ctrl+G / Ctrl+Shift+G",
            "Avançar / recuar camada: Ctrl+] / Ctrl+[ (com Shift: frente / trás)",
            "Mover: setas (Shift = 10 px) · Alt ao arrastar: sem encaixe",
            "Zoom: Ctrl+roda do mouse, Ctrl +/−, Ctrl+0 = 100%",
            "Excluir: Delete · Menu de contexto: botão direito",
            "Nós (Bézier): Enter termina · Esc cancela · Delete remove nó · duplo clique alterna canto/suave",
            "Esta ajuda: ?"
        ].join("\n"),
        confirmText: "Fechar"
    });
}

// ----- camadas: olho e duplo clique para renomear -----
const originalRenderLayers = renderLayers;
renderLayers = function() {
    originalRenderLayers();
    const ordered = getOrderedShapes().slice().reverse();
    layersList.querySelectorAll(".layer-item").forEach(function(row, index) {
        const shape = ordered[index];
        row._shape = shape;
        const nameSpan = row.querySelector(".layer-item-name");
        if (shape.dataset.name) nameSpan.textContent = shape.dataset.name;
        row.classList.toggle("layer-hidden", shape.dataset.hidden === "true");
        const eye = document.createElement("span");
        eye.className = "layer-item-lock layer-eye";
        eye.setAttribute("role", "button");
        eye.setAttribute("aria-label", shape.dataset.hidden === "true" ? "Exibir camada" : "Ocultar camada");
        eye.title = shape.dataset.hidden === "true" ? "Exibir" : "Ocultar";
        eye.textContent = shape.dataset.hidden === "true" ? "🚫" : "👁";
        eye.addEventListener("click", function(event) {
            event.stopPropagation();
            setHidden(shape, shape.dataset.hidden !== "true");
            renderLayers();
            recordHistory();
        });
        row.appendChild(eye);
        row.addEventListener("dblclick", function(event) {
            if (event.target === eye) return;
            renameLayer(shape);
        });
    });
};

// ----- grade configurável e encaixe na grade -----
const gridSizeInput = document.getElementById("gridSize");
const snapToGridInput = document.getElementById("snapToGrid");
function applyGridSettings() {
    const size = Math.max(4, Math.min(400, Number(gridSizeInput.value) || 20));
    canvas.style.setProperty("--grid-size", size + "px");
    try { localStorage.setItem("studioDesignGrid", JSON.stringify({ size: size, snap: snapToGridInput.checked })); } catch (error) { /* sem armazenamento: só não lembra */ }
}
try {
    const savedGrid = JSON.parse(localStorage.getItem("studioDesignGrid") || "null");
    if (savedGrid) { gridSizeInput.value = savedGrid.size || 20; snapToGridInput.checked = Boolean(savedGrid.snap); }
} catch (error) { /* ignora preferências inválidas */ }
gridSizeInput.addEventListener("input", applyGridSettings);
snapToGridInput.addEventListener("change", applyGridSettings);
applyGridSettings();
document.getElementById("showShortcuts").addEventListener("click", showShortcutsHelp);

// ==========================================
// TRANSFORMAÇÃO E SELEÇÃO (Etapa 13)
// ==========================================
function applyFlipVars(shape) {
    shape.style.setProperty("--flip-x", shape.dataset.flipX === "true" ? "-1" : "1");
    shape.style.setProperty("--flip-y", shape.dataset.flipY === "true" ? "-1" : "1");
}

// Espelha cada elemento selecionado no próprio lugar. Caminhos vetoriais têm a geometria invertida
// (assim a edição de nós continua exata); os demais usam um espelhamento não destrutivo (data-flip-x/y).
function flipSelection(axis) {
    const targets = selectionInOrder().filter(function(shape) { return !isLocked(shape); });
    if (!targets.length) { showNotification("Selecione um elemento destravado para espelhar."); return; }
    targets.forEach(function(shape) {
        if (shape.dataset.type === "path") {
            const path = JSON.parse(shape.dataset.path);
            const mirror = function(vec) { return vec ? (axis === "x" ? [-vec[0], vec[1]] : [vec[0], -vec[1]]) : vec; };
            const mirrorNodes = function(list) {
                return list.map(function(node) {
                    const copy = Object.assign({}, node, axis === "x" ? { x: 1 - node.x } : { y: 1 - node.y });
                    if (node.i) copy.i = mirror(node.i);
                    if (node.o) copy.o = mirror(node.o);
                    return copy;
                });
            };
            path.nodes = mirrorNodes(path.nodes);
            if (Array.isArray(path.sub)) path.sub = path.sub.map(function(sub) { return { closed: sub.closed, nodes: mirrorNodes(sub.nodes) }; });
            shape.dataset.path = JSON.stringify(path);
            renderPathShape(shape);
        } else {
            const key = axis === "x" ? "flipX" : "flipY";
            if (shape.dataset[key] === "true") delete shape.dataset[key]; else shape.dataset[key] = "true";
            applyFlipVars(shape);
        }
    });
    updateSelectionBox();
    recordHistory();
}

// ----- alça de rotação na prancheta -----
const rotateHandle = document.createElement("button");
rotateHandle.type = "button";
rotateHandle.className = "rotate-handle";
rotateHandle.setAttribute("aria-label", "Girar elemento (Shift = passos de 15°)");
rotateHandle.title = "Girar (Shift = 15°)";
selectionBox.appendChild(rotateHandle);
let rotating = null;

function setShapeRotation(shape, degrees) {
    const value = ((Math.round(degrees) % 360) + 360) % 360;
    shape.dataset.rotation = String(value);
    shape.style.setProperty("--rotation", value + "deg");
    if (shape === selectedShape) {
        shapeRotation.value = String(value);
        rotationValue.textContent = value + "°";
    }
}

rotateHandle.addEventListener("pointerdown", function(event) {
    if (event.button !== 0 || !selectedShape || extraSelection.size || isLocked(selectedShape)) return;
    event.preventDefault();
    event.stopPropagation();
    const box = selectedShape.getBoundingClientRect();
    rotating = { shape: selectedShape, cx: box.left + box.width / 2, cy: box.top + box.height / 2, before: selectedShape.dataset.rotation || "0" };
    rotateHandle.setPointerCapture(event.pointerId);
});
rotateHandle.addEventListener("pointermove", function(event) {
    if (!rotating) return;
    let angle = Math.atan2(event.clientY - rotating.cy, event.clientX - rotating.cx) * 180 / Math.PI + 90;
    if (event.shiftKey) angle = Math.round(angle / 15) * 15;
    setShapeRotation(rotating.shape, angle);
    updateSelectionBox();
});
function finishRotate() {
    if (!rotating) return;
    const changed = (rotating.shape.dataset.rotation || "0") !== rotating.before;
    rotating = null;
    updateSelectionBox();
    if (changed) recordHistory();
}
rotateHandle.addEventListener("pointerup", finishRotate);
rotateHandle.addEventListener("pointercancel", finishRotate);

// ----- selecionar semelhantes -----
function selectSimilar() {
    const base = selectedShape;
    if (!base) { showNotification("Selecione um elemento de referência."); return; }
    const signature = function(shape) {
        return [shape.dataset.type, shape.dataset.color || "", shape.dataset.gradient || "", Number(shape.dataset.strokeWidth) > 0 ? shape.dataset.strokeColor : ""].join("|");
    };
    const wanted = signature(base);
    const similar = getOrderedShapes().filter(function(shape) { return shape.dataset.hidden !== "true" && signature(shape) === wanted; });
    setExtraSelection(similar);
    showNotification(similar.length + (similar.length === 1 ? " elemento semelhante (mesmo tipo e cor)." : " elementos semelhantes (mesmo tipo e cor)."));
}

// ----- duplicar com deslocamento configurável -----
async function duplicateWithOffset() {
    const list = selectionInOrder();
    if (!list.length) { showNotification("Selecione o que será duplicado."); return; }
    const answer = await studioPrompt({
        title: "Duplicar com deslocamento",
        message: "Informe: deslocamento X, deslocamento Y e número de cópias (ex.: 60, 0, 4).",
        input: { label: "X, Y, CÓPIAS", value: "40, 40, 1", maxLength: 30, requiredMessage: "Digite três números separados por vírgula." },
        confirmText: "Duplicar"
    });
    if (answer === null) return;
    const parts = answer.split(/[;,\s]+/).filter(Boolean).map(Number);
    if (parts.length !== 3 || parts.some(function(n) { return !isFinite(n); }) || parts[2] < 1 || parts[2] > 50 || Math.round(parts[2]) !== parts[2]) {
        showNotification("Use três números: X, Y e cópias (inteiro de 1 a 50).");
        return;
    }
    const sources = list.map(function(shape) { return { item: shapeToItem(shape, 0), group: shape.dataset.group || "" }; });
    let created = [];
    for (let copy = 1; copy <= parts[2]; copy++) {
        const groupMap = {};
        created = sources.map(function(entry) {
            const shape = createShape(Object.assign({}, entry.item, {
                left: (parseFloat(entry.item.left) + parts[0] * copy) + "px",
                top: (parseFloat(entry.item.top) + parts[1] * copy) + "px",
                layer: getOrderedShapes().length + 2
            }));
            if (entry.group) {
                if (!groupMap[entry.group]) groupMap[entry.group] = newGroupId();
                shape.dataset.group = groupMap[entry.group];
            }
            return shape;
        });
    }
    normalizeLayers();
    setExtraSelection(created);
    recordHistory();
    showNotification(parts[2] + (parts[2] === 1 ? " cópia criada." : " cópias criadas."));
}

// ----- conta-gotas -----
let eyedropperActive = false;
const recentColors = [];
function loadRecentColors() {
    try { JSON.parse(localStorage.getItem("studioDesignRecentColors") || "[]").forEach(function(c) { if (HEX_COLOR.test(c)) recentColors.push(c); }); } catch (error) { /* sem histórico */ }
}
loadRecentColors();
function rememberColor(color) {
    const index = recentColors.indexOf(color);
    if (index !== -1) recentColors.splice(index, 1);
    recentColors.unshift(color);
    recentColors.length = Math.min(recentColors.length, 16);
    try { localStorage.setItem("studioDesignRecentColors", JSON.stringify(recentColors)); } catch (error) { /* sem armazenamento */ }
}

function mixHex(a, b, t) {
    const ca = hexToRgb(a), cb = hexToRgb(b);
    return "#" + ca.map(function(v, k) { return Math.round(v + (cb[k] - v) * t).toString(16).padStart(2, "0"); }).join("");
}

function gradientColorAt(shape, clientX, clientY) {
    const g = parseGradient(shape);
    const box = shape.getBoundingClientRect();
    const scale = Number(zoomRange.value) / 100;
    const rad = -(Number(shape.dataset.rotation) || 0) * Math.PI / 180;
    const dx = (clientX - (box.left + box.width / 2)) / scale;
    const dy = (clientY - (box.top + box.height / 2)) / scale;
    let lx = dx * Math.cos(rad) - dy * Math.sin(rad);
    let ly = dx * Math.sin(rad) + dy * Math.cos(rad);
    if (shape.dataset.flipX === "true") lx = -lx;
    if (shape.dataset.flipY === "true") ly = -ly;
    const w = shape.offsetWidth, h = shape.offsetHeight;
    let t;
    if (g.type === "radial") {
        t = Math.sqrt(Math.pow(lx / (w / 2 * Math.SQRT2), 2) + Math.pow(ly / (h / 2 * Math.SQRT2), 2));
    } else {
        const a = g.angle * Math.PI / 180;
        const ux = Math.sin(a), uy = -Math.cos(a);
        const half = (Math.abs(w * ux) + Math.abs(h * uy)) / 2;
        t = (lx * ux + ly * uy) / (2 * half) + 0.5;
    }
    return interpolateStops(g.stops, Math.max(0, Math.min(1, t))).c;
}

// Elemento visível mais alto sob o ponteiro (ignora caixa de seleção, alças, barra contextual e demais camadas de edição).
function shapeAtPoint(clientX, clientY) {
    const stack = document.elementsFromPoint(clientX, clientY);
    for (let i = 0; i < stack.length; i++) {
        const shape = stack[i].closest ? stack[i].closest(".shape") : null;
        if (shape && shape.dataset.hidden !== "true") return shape;
    }
    return null;
}

function sampleColorAt(clientX, clientY) {
    const shape = shapeAtPoint(clientX, clientY);
    if (shape) {
        if (shape.dataset.type === "image") return { error: "Imagens não têm uma cor única; clique em uma forma, texto ou no fundo." };
        if (parseGradient(shape)) return { color: gradientColorAt(shape, clientX, clientY) };
        if (Number(shape.dataset.strokeWidth) > 0 && shape.dataset.type !== "path" && HEX_COLOR.test(shape.dataset.strokeColor || "")) return { color: shape.dataset.strokeColor };
        if (HEX_COLOR.test(shape.dataset.color || "")) return { color: shape.dataset.color.toLowerCase() };
    }
    return { color: (transparentBackground.checked ? "#ffffff" : canvasBackground.value).toLowerCase() };
}

// Fluxo em duas etapas: 1) clique numa cor para capturar; 2) clique em quantos elementos quiser para aplicar.
let pickedColor = null;
const eyedropperChip = document.createElement("div");
eyedropperChip.id = "eyedropperChip";
eyedropperChip.setAttribute("role", "status");
eyedropperChip.hidden = true;
eyedropperChip.innerHTML = '<span class="eyedropper-swatch" id="eyedropperSwatch"></span><span class="eyedropper-text" id="eyedropperText"></span><button type="button" id="eyedropperApplySelection">Aplicar à seleção</button><button type="button" id="eyedropperDone">Concluir</button>';
document.body.appendChild(eyedropperChip);

function updateEyedropperChip() {
    eyedropperChip.hidden = !eyedropperActive;
    if (!eyedropperActive) return;
    const swatch = document.getElementById("eyedropperSwatch"), text = document.getElementById("eyedropperText");
    swatch.style.background = pickedColor || "transparent";
    swatch.classList.toggle("empty", !pickedColor);
    text.textContent = pickedColor
        ? pickedColor.toUpperCase() + " capturada. Clique num elemento para aplicar (clique no fundo para pintar a prancheta). Alt+clique captura outra cor."
        : "Conta-gotas: clique numa cor para capturar.";
    const toSelection = document.getElementById("eyedropperApplySelection");
    toSelection.hidden = !(pickedColor && getSelectedShapes().length);
    document.querySelectorAll('[data-editor-tool="eyedropper"]').forEach(function(button) {
        if (pickedColor) button.style.setProperty("--picked", pickedColor); else button.style.removeProperty("--picked");
        button.classList.toggle("has-color", Boolean(pickedColor));
    });
}

function setEyedropper(active) {
    if (eyedropperActive !== active) pickedColor = null;
    eyedropperActive = active;
    canvas.style.cursor = active ? "crosshair" : "";
    updateEyedropperChip();
}

canvas.addEventListener("pointerdown", function(event) {
    if (!eyedropperActive || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    if (!pickedColor || event.altKey) {
        const result = sampleColorAt(event.clientX, event.clientY);
        if (result.error) { showNotification(result.error); return; }
        pickedColor = result.color;
        rememberColor(result.color);
        try { navigator.clipboard.writeText(result.color).catch(function() { /* sem permissão */ }); } catch (error) { /* sem acesso à área de transferência */ }
        updateEyedropperChip();
        showNotification("Cor " + result.color + " capturada. Agora clique no elemento que deve recebê-la.", 3500);
        return;
    }
    const target = shapeAtPoint(event.clientX, event.clientY);
    if (target && target.dataset.type === "image") { showNotification("Imagens não têm cor de preenchimento."); return; }
    if (target && isLocked(target)) { showNotification("Esse elemento está travado."); return; }
    if (target) selectShape(target); else selectShape(null);
    const where = applyPaletteColor(pickedColor, event.shiftKey);
    if (where === "shapes") showNotification("Cor " + pickedColor + " aplicada." + (event.shiftKey ? " (cor final do degradê)" : ""), 2500);
    updateEyedropperChip();
}, true);
document.getElementById("eyedropperApplySelection").addEventListener("click", function() {
    if (!pickedColor) return;
    applyPaletteColor(pickedColor, false);
    showNotification("Cor " + pickedColor + " aplicada à seleção.", 2500);
});
document.getElementById("eyedropperDone").addEventListener("click", function() { setEyedropper(false); setActiveRailTool("select"); });
document.querySelectorAll("[data-editor-tool]").forEach(function(button) {
    button.addEventListener("click", function() {
        const isEye = button.dataset.editorTool === "eyedropper";
        setEyedropper(isEye);
        if (isEye) { setActiveRailTool("eyedropper"); updateEyedropperChip(); }
    });
});
document.addEventListener("keydown", function(event) {
    if (event.ctrlKey || event.metaKey || event.altKey || editorView.hidden || document.querySelector(".studio-dialog") || isTextEditing(event.target)) return;
    if (typeof penState !== "undefined" && penState) return;
    if (event.key.toLowerCase() === "i") { event.preventDefault(); document.querySelector('[data-editor-tool="eyedropper"]').click(); }
    if (event.key === "Escape" && eyedropperActive) { setEyedropper(false); setActiveRailTool("select"); }
});

// ----- seleção por área (retângulo de seleção) -----
let marquee = null;
canvas.addEventListener("pointerdown", function(event) {
    if (event.button !== 0 || event.target !== canvas || eyedropperActive || spaceHeld || freeTool) return;
    if (currentRailTool === "hand" || currentRailTool === "pen") return;
    if (typeof penState !== "undefined" && penState) return;
    const rect = canvas.getBoundingClientRect();
    const scale = Number(zoomRange.value) / 100;
    marquee = { startX: (event.clientX - rect.left) / scale, startY: (event.clientY - rect.top) / scale, scale: scale, rect: rect, element: null, moved: false, add: event.shiftKey, base: event.shiftKey ? selectionInOrder() : [] };
}, true);
document.addEventListener("pointermove", function(event) {
    if (!marquee) return;
    const x = (event.clientX - marquee.rect.left) / marquee.scale;
    const y = (event.clientY - marquee.rect.top) / marquee.scale;
    if (!marquee.moved && Math.hypot(x - marquee.startX, y - marquee.startY) * marquee.scale < 4) return;
    marquee.moved = true;
    if (!marquee.element) {
        marquee.element = document.createElement("div");
        marquee.element.className = "marquee-box";
        canvas.appendChild(marquee.element);
    }
    const left = Math.min(x, marquee.startX), top = Math.min(y, marquee.startY);
    const w = Math.abs(x - marquee.startX), h = Math.abs(y - marquee.startY);
    Object.assign(marquee.element.style, { left: left + "px", top: top + "px", width: w + "px", height: h + "px" });
    marquee.box = { left: left, top: top, right: left + w, bottom: top + h };
});
function finishMarquee() {
    if (!marquee) return;
    const current = marquee;
    marquee = null;
    if (current.element) current.element.remove();
    if (!current.moved || !current.box) return;
    suppressCanvasClick = true;
    setTimeout(function() { suppressCanvasClick = false; }, 0);
    const hits = getOrderedShapes().filter(function(shape) {
        if (shape.dataset.hidden === "true") return false;
        const b = getSelectionBounds([shape]);
        return b.left < current.box.right && b.right > current.box.left && b.top < current.box.bottom && b.bottom > current.box.top;
    });
    const merged = current.base.concat(hits.filter(function(shape) { return current.base.indexOf(shape) === -1; }));
    setExtraSelection(merged);
    if (merged.length) showNotification(merged.length + (merged.length === 1 ? " elemento selecionado." : " elementos selecionados."));
}
let suppressCanvasClick = false;
document.addEventListener("pointerup", finishMarquee);
document.addEventListener("pointercancel", finishMarquee);
canvas.addEventListener("click", function(event) {
    if (suppressCanvasClick) { event.stopPropagation(); event.preventDefault(); }
}, true);

document.getElementById("flipHorizontal").addEventListener("click", function() { flipSelection("x"); });
document.getElementById("flipVertical").addEventListener("click", function() { flipSelection("y"); });

// ==========================================
// FERRAMENTAS VETORIAIS (Etapa 12)
// ==========================================

// ----- utilidades geométricas (pixels) -----
function vAdd(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
function vSub(a, b) { return [a[0] - b[0], a[1] - b[1]]; }
function vMul(a, k) { return [a[0] * k, a[1] * k]; }
function vDot(a, b) { return a[0] * b[0] + a[1] * b[1]; }
function vLen(a) { return Math.hypot(a[0], a[1]); }
function vNorm(a) { const l = vLen(a) || 1; return [a[0] / l, a[1] / l]; }

// Caminho do elemento em pixels da prancheta (aplica posição e rotação; as alças viram deslocamentos em pixels).
function pathToCanvasPixels(shape) {
    const path = parsePath(shape);
    const w = shape.offsetWidth, h = shape.offsetHeight;
    const cx = parseFloat(shape.style.left) || 0, cy = parseFloat(shape.style.top) || 0;
    const angle = (Number(shape.dataset.rotation) || 0) * Math.PI / 180;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const rot = function(x, y) { return [x * cos - y * sin, x * sin + y * cos]; };
    const convert = function(p) {
        return {
            closed: Boolean(p.closed),
            nodes: p.nodes.map(function(node) {
                const pos = rot(node.x * w - w / 2, node.y * h - h / 2);
                return {
                    x: cx + pos[0], y: cy + pos[1],
                    i: node.i ? rot(node.i[0] * w, node.i[1] * h) : null,
                    o: node.o ? rot(node.o[0] * w, node.o[1] * h) : null,
                    smooth: Boolean(node.smooth), sym: Boolean(node.sym)
                };
            })
        };
    };
    const result = convert(path);
    if (Array.isArray(path.sub) && path.sub.length) result.sub = path.sub.map(convert);
    return result;
}

function copyPathAppearance(from, to) {
    ["gradient", "shadow", "name", "group"].forEach(function(key) { if (from.dataset[key]) to.dataset[key] = from.dataset[key]; });
    if (from.style.opacity) to.style.opacity = from.style.opacity;
    if (from.dataset.opacity) to.dataset.opacity = from.dataset.opacity;
    if (from.dataset.strokeWidth && from.dataset.type === "path") { /* contorno já vem pelas opções */ }
    applyEffects(to);
}

function pathStyleOptions(shape) {
    return {
        color: shape.dataset.color || "#6633ff",
        fillNone: shape.dataset.fillNone === "true",
        strokeWidth: parseFloat(shape.dataset.strokeWidth) || 0,
        strokeColor: shape.dataset.strokeColor || "#000000",
        silent: true
    };
}

// ----- ajuste de curvas de Bézier a uma sequência de pontos (algoritmo de Schneider) -----
function fitBezierRun(points, maxError) {
    const n = points.length;
    if (n < 2) return [];
    const reach = Math.min(3, n - 1);
    const left = vNorm(vSub(points[reach], points[0]));
    const right = vNorm(vSub(points[n - 1 - reach], points[n - 1]));
    const beziers = [];
    fitCubicRecursive(points, left, right, maxError * maxError, beziers, 0);
    return beziers;
}

function bezierAt(b, t) { return bezierPoint(b[0], b[1], b[2], b[3], t); }
function bezierDerivative(b, t, order) {
    const u = 1 - t;
    if (order === 1) {
        return [
            3 * u * u * (b[1][0] - b[0][0]) + 6 * u * t * (b[2][0] - b[1][0]) + 3 * t * t * (b[3][0] - b[2][0]),
            3 * u * u * (b[1][1] - b[0][1]) + 6 * u * t * (b[2][1] - b[1][1]) + 3 * t * t * (b[3][1] - b[2][1])
        ];
    }
    return [
        6 * u * (b[2][0] - 2 * b[1][0] + b[0][0]) + 6 * t * (b[3][0] - 2 * b[2][0] + b[1][0]),
        6 * u * (b[2][1] - 2 * b[1][1] + b[0][1]) + 6 * t * (b[3][1] - 2 * b[2][1] + b[1][1])
    ];
}

function chordParameters(points) {
    const u = [0];
    for (let k = 1; k < points.length; k++) u.push(u[k - 1] + vLen(vSub(points[k], points[k - 1])));
    const total = u[u.length - 1] || 1;
    return u.map(function(value) { return value / total; });
}

function generateBezier(points, u, tan1, tan2) {
    const first = points[0], last = points[points.length - 1];
    const C = [[0, 0], [0, 0]], X = [0, 0];
    for (let k = 0; k < points.length; k++) {
        const t = u[k], mt = 1 - t;
        const b0 = mt * mt * mt, b1 = 3 * mt * mt * t, b2 = 3 * mt * t * t, b3 = t * t * t;
        const a1 = vMul(tan1, b1), a2 = vMul(tan2, b2);
        C[0][0] += vDot(a1, a1); C[0][1] += vDot(a1, a2);
        C[1][1] += vDot(a2, a2);
        const tmp = vSub(points[k], vAdd(vMul(first, b0 + b1), vMul(last, b2 + b3)));
        X[0] += vDot(a1, tmp); X[1] += vDot(a2, tmp);
    }
    C[1][0] = C[0][1];
    const det = C[0][0] * C[1][1] - C[1][0] * C[0][1];
    const segLength = vLen(vSub(last, first));
    let alpha1, alpha2;
    if (Math.abs(det) > 1e-12) {
        alpha1 = (X[0] * C[1][1] - X[1] * C[0][1]) / det;
        alpha2 = (C[0][0] * X[1] - C[1][0] * X[0]) / det;
    } else { alpha1 = alpha2 = 0; }
    const epsilon = 1e-6 * segLength;
    if (alpha1 < epsilon || alpha2 < epsilon) { alpha1 = alpha2 = segLength / 3; }
    return [first, vAdd(first, vMul(tan1, alpha1)), vAdd(last, vMul(tan2, alpha2)), last];
}

function refineParameters(bez, points, u) {
    return u.map(function(t, k) {
        const d = vSub(bezierAt(bez, t), points[k]);
        const d1 = bezierDerivative(bez, t, 1), d2 = bezierDerivative(bez, t, 2);
        const numerator = vDot(d, d1);
        const denominator = vDot(d1, d1) + vDot(d, d2);
        return denominator === 0 ? t : Math.max(0, Math.min(1, t - numerator / denominator));
    });
}

function maxFitError(points, bez, u) {
    let worst = 0, index = Math.floor(points.length / 2);
    for (let k = 1; k < points.length - 1; k++) {
        const d = vSub(bezierAt(bez, u[k]), points[k]);
        const sq = vDot(d, d);
        if (sq >= worst) { worst = sq; index = k; }
    }
    return { error: worst, index: index };
}

function fitCubicRecursive(points, tan1, tan2, sqError, out, depth) {
    if (points.length === 2) {
        const dist = vLen(vSub(points[1], points[0])) / 3;
        out.push([points[0], vAdd(points[0], vMul(tan1, dist)), vAdd(points[1], vMul(tan2, dist)), points[1]]);
        return;
    }
    let u = chordParameters(points);
    let bez = generateBezier(points, u, tan1, tan2);
    let fit = maxFitError(points, bez, u);
    if (fit.error < sqError) { out.push(bez); return; }
    if (fit.error < sqError * 16) {
        for (let attempt = 0; attempt < 4; attempt++) {
            u = refineParameters(bez, points, u);
            bez = generateBezier(points, u, tan1, tan2);
            fit = maxFitError(points, bez, u);
            if (fit.error < sqError) { out.push(bez); return; }
        }
    }
    if (depth > 24) { out.push(bez); return; }
    const split = Math.max(1, Math.min(points.length - 2, fit.index));
    let centerTangent = vNorm(vSub(points[split - 1], points[split + 1]));
    if (!isFinite(centerTangent[0])) centerTangent = [1, 0];
    fitCubicRecursive(points.slice(0, split + 1), tan1, centerTangent, sqError, out, depth + 1);
    fitCubicRecursive(points.slice(split), vMul(centerTangent, -1), tan2, sqError, out, depth + 1);
}

// Beziers [p0,p1,p2,p3]... -> nós (a 1ª tem só alça de saída e a última só de entrada).
function beziersToNodes(beziers) {
    const nodes = [];
    beziers.forEach(function(b, k) {
        if (k === 0) nodes.push({ x: b[0][0], y: b[0][1], i: null, o: vSub(b[1], b[0]), smooth: false, sym: false });
        else nodes[nodes.length - 1].o = vSub(b[1], b[0]);
        nodes.push({ x: b[3][0], y: b[3][1], i: vSub(b[2], b[3]), o: null, smooth: true, sym: false });
    });
    if (nodes.length) nodes[nodes.length - 1].smooth = false;
    return nodes;
}

function rdp(points, tolerance) {
    if (points.length < 3) return points.slice();
    const a = points[0], b = points[points.length - 1];
    const ab = vSub(b, a), abLen = vLen(ab) || 1e-9;
    let worst = -1, index = 0;
    for (let k = 1; k < points.length - 1; k++) {
        const ap = vSub(points[k], a);
        const d = Math.abs(ap[0] * ab[1] - ap[1] * ab[0]) / abLen;
        if (d > worst) { worst = d; index = k; }
    }
    if (worst <= tolerance) return [a, b];
    return rdp(points.slice(0, index + 1), tolerance).slice(0, -1).concat(rdp(points.slice(index), tolerance));
}

// Ajusta uma polilinha densa: cantos vivos continuam retos, trechos suaves viram curvas.
function fitPolyline(points, closed, tolerance, cornerAngle, rdpTolerance) {
    const rdpTol = rdpTolerance || Math.min(tolerance, 0.7);
    let simplified;
    if (closed && points.length > 3) {
        // laço fechado (1º ponto = último): divide no ponto mais distante do início, senão o RDP não tem base
        let far = 1, best = -1;
        for (let k = 1; k < points.length - 1; k++) { const d = vLen(vSub(points[k], points[0])); if (d > best) { best = d; far = k; } }
        simplified = rdp(points.slice(0, far + 1), rdpTol).slice(0, -1).concat(rdp(points.slice(far), rdpTol));
    } else simplified = rdp(points, rdpTol);
    const pts = simplified;
    if (pts.length < 2) return { closed: false, nodes: pts.map(function(p) { return { x: p[0], y: p[1], i: null, o: null, smooth: false }; }) };
    // detectar cantos
    const isCorner = pts.map(function(p, k) {
        if (!closed && (k === 0 || k === pts.length - 1)) return true;
        if (closed && k === pts.length - 1) return false; // repete o ponto 0
        const before = closed && k === 0 ? pts[pts.length - 2] : pts[k - 1];
        const v1 = vNorm(vSub(p, before)), v2 = vNorm(vSub(pts[k + 1], p));
        const turn = Math.acos(Math.max(-1, Math.min(1, vDot(v1, v2)))) * 180 / Math.PI;
        const l1 = vLen(vSub(p, before)), l2 = vLen(vSub(pts[k + 1], p));
        return turn > cornerAngle && l1 > tolerance * 2 && l2 > tolerance * 2;
    });
    // mapear cantos para índices da polilinha densa original
    const cornerIdx = [];
    let search = 0;
    pts.forEach(function(p, k) {
        if (!isCorner[k]) return;
        for (let m = search; m < points.length; m++) {
            if (points[m][0] === p[0] && points[m][1] === p[1]) { cornerIdx.push(m); search = m; break; }
        }
    });
    if (closed && !cornerIdx.length) {
        // laço suave sem cantos: divide em duas metades (início e ponto mais distante) para o ajuste não degenerar
        let far = 1, best = -1;
        for (let m = 1; m < points.length - 1; m++) { const d = vLen(vSub(points[m], points[0])); if (d > best) { best = d; far = m; } }
        cornerIdx.push(0, far);
    }
    const nodes = [];
    const bounds = closed ? cornerIdx.concat([cornerIdx[0] + points.length - 1]) : cornerIdx;
    const dense = closed ? points.concat(points.slice(1)) : points;
    for (let r = 0; r + 1 < bounds.length; r++) {
        const run = dense.slice(bounds[r], bounds[r + 1] + 1);
        if (run.length < 2) continue;
        const straight = rdp(run, tolerance);
        const flat = straight.length === 2 && run.every(function(p) {
            const ab = vSub(straight[1], straight[0]), ap = vSub(p, straight[0]);
            return Math.abs(ap[0] * ab[1] - ap[1] * ab[0]) / (vLen(ab) || 1) <= tolerance;
        });
        const runNodes = flat
            ? [{ x: straight[0][0], y: straight[0][1], i: null, o: null, smooth: false }, { x: straight[1][0], y: straight[1][1], i: null, o: null, smooth: false }]
            : beziersToNodes(fitBezierRun(run, tolerance));
        runNodes.forEach(function(node, k) {
            if (k === 0 && nodes.length) {
                const joint = nodes[nodes.length - 1];
                joint.o = node.o;
                // alças quase opostas = ponto de curva suave; senão é um canto com alças
                let smoothJoint = false;
                if (joint.i && joint.o) {
                    const a = vNorm(joint.i), b = vNorm(joint.o);
                    smoothJoint = vDot(a, b) < -0.985;
                }
                joint.smooth = smoothJoint;
            }
            else nodes.push(node);
        });
    }
    if (closed && nodes.length > 1) {
        const last = nodes.pop();
        nodes[0].i = last.i;
    }
    return { closed: closed, nodes: tidyFittedNodes(nodes, closed, tolerance) };
}

// Trechos cujas alças ficam quase sobre a corda viram retas; nós retos alinhados são fundidos.
function tidyFittedNodes(nodes, closed, tolerance) {
    const distToLine = function(p, a, b) {
        const ab = vSub(b, a), len = vLen(ab);
        if (len < 1e-9) return vLen(vSub(p, a));
        const ap = vSub(p, a);
        return Math.abs(ap[0] * ab[1] - ap[1] * ab[0]) / len;
    };
    const count = nodes.length;
    const segmentCount = closed ? count : count - 1;
    for (let k = 0; k < segmentCount; k++) {
        const a = nodes[k], b = nodes[(k + 1) % count];
        const A = [a.x, a.y], B = [b.x, b.y];
        const c1 = a.o ? [a.x + a.o[0], a.y + a.o[1]] : A;
        const c2 = b.i ? [b.x + b.i[0], b.y + b.i[1]] : B;
        if (distToLine(c1, A, B) <= tolerance * 0.6 && distToLine(c2, A, B) <= tolerance * 0.6) { a.o = null; b.i = null; }
    }
    let list = nodes.slice();
    let changed = true;
    while (changed && list.length > (closed ? 3 : 2)) {
        changed = false;
        for (let k = 0; k < list.length; k++) {
            const node = list[k];
            if (node.i || node.o) continue;
            if (!closed && (k === 0 || k === list.length - 1)) continue;
            const prev = list[(k - 1 + list.length) % list.length], next = list[(k + 1) % list.length];
            if (prev.o || next.i) continue;
            if (distToLine([node.x, node.y], [prev.x, prev.y], [next.x, next.y]) <= tolerance * 0.4) {
                list.splice(k, 1); changed = true; break;
            }
        }
    }
    return list.map(function(node) { if (!node.i && !node.o) node.smooth = false; return node; });
}

// Pontos do contorno (amostrados) de um caminho em pixels; devolve também o índice do nó de cada ponto.
function flattenPath(path, stepsPerSegment) {
    const points = [];
    const owner = [];
    const segs = pathSegments(path);
    segs.forEach(function(pair, s) {
        const c = segmentControls(path.nodes[pair[0]], path.nodes[pair[1]]);
        const straight = !path.nodes[pair[0]].o && !path.nodes[pair[1]].i;
        const steps = straight ? 1 : stepsPerSegment;
        for (let k = (s === 0 ? 0 : 1); k <= steps; k++) {
            points.push(bezierPoint(c[0], c[1], c[2], c[3], k / steps));
            owner.push(k === steps ? pair[1] : pair[0]);
        }
    });
    return { points: points, owner: owner };
}

// ----- edição de nós: tipos, dividir, arredondar, simplificar -----
function syncNodeTools() {
    const box = document.getElementById("nodeTools");
    if (box) box.hidden = !vectorEdit;
}

function localPixelsOf(path, w, h) {
    const conv = function(p) {
        return {
            closed: p.closed,
            nodes: p.nodes.map(function(node) {
                return { x: node.x * w, y: node.y * h, i: node.i ? [node.i[0] * w, node.i[1] * h] : null, o: node.o ? [node.o[0] * w, node.o[1] * h] : null, smooth: Boolean(node.smooth), sym: Boolean(node.sym) };
            })
        };
    };
    const r = conv(path);
    if (path.sub) r.sub = path.sub.map(conv);
    return r;
}
function normalizedOf(px, w, h) {
    const conv = function(p) {
        return {
            closed: p.closed,
            nodes: p.nodes.map(function(node) {
                return { x: node.x / w, y: node.y / h, i: node.i ? [node.i[0] / w, node.i[1] / h] : null, o: node.o ? [node.o[0] / w, node.o[1] / h] : null, smooth: Boolean(node.smooth), sym: Boolean(node.sym) };
            })
        };
    };
    const r = conv(px);
    if (px.sub) r.sub = px.sub.map(conv);
    return r;
}

function setSelectedNodeType(type) {
    if (!vectorEdit || vectorEdit.sel === null) { showNotification("Selecione um nó para mudar o tipo."); return; }
    const w = vectorEdit.shape.offsetWidth, h = vectorEdit.shape.offsetHeight;
    const nodes = vectorEdit.path.nodes;
    const index = vectorEdit.sel;
    const node = nodes[index];
    if (type === "corner") {
        node.smooth = false; node.sym = false;
    } else {
        if (!node.o && !node.i) {
            const previous = nodes[(index - 1 + nodes.length) % nodes.length];
            const next = nodes[(index + 1) % nodes.length];
            const dx = (next.x - previous.x) * w, dy = (next.y - previous.y) * h;
            const length = Math.hypot(dx, dy) || 1;
            const reach = Math.min(Math.hypot((node.x - previous.x) * w, (node.y - previous.y) * h), Math.hypot((next.x - node.x) * w, (next.y - node.y) * h)) / 3;
            node.o = [(dx / length) * reach / w, (dy / length) * reach / h];
            node.i = [-node.o[0], -node.o[1]];
        } else {
            // alinha as duas alças na mesma reta (simétrico: também com o mesmo comprimento)
            const o = node.o || [-node.i[0], -node.i[1]];
            const i = node.i || [-node.o[0], -node.o[1]];
            const oLen = Math.hypot(o[0] * w, o[1] * h) || 1;
            const iLen = Math.hypot(i[0] * w, i[1] * h);
            const factor = type === "symmetric" ? -1 : -(iLen || oLen) / oLen;
            node.o = o;
            node.i = [o[0] * factor, o[1] * factor];
        }
        node.smooth = true; node.sym = type === "symmetric";
    }
    commitVectorPath();
}

// Divide o caminho no nó selecionado (aberto: 2 caminhos; fechado: 1 caminho aberto começando/terminando no nó).
function splitPathAtSelectedNode() {
    if (!vectorEdit || vectorEdit.sel === null) { showNotification("Selecione o nó onde o caminho será dividido."); return; }
    const shape = vectorEdit.shape;
    const index = vectorEdit.sel;
    exitVectorEdit();
    const px = pathToCanvasPixels(shape);
    const nodes = px.nodes;
    const clone = function(node, patch) { return Object.assign({}, node, patch || {}); };
    const style = pathStyleOptions(shape);
    let parts = [];
    if (px.closed) {
        const ordered = nodes.slice(index).concat(nodes.slice(0, index));
        const start = clone(ordered[0], { i: null });
        const end = clone(ordered[0], { o: null });
        parts.push(ordered.slice(1).length ? [start].concat(ordered.slice(1), [end]) : [start, end]);
        parts[0][0].smooth = false; parts[0][parts[0].length - 1].smooth = false;
    } else {
        if (index <= 0 || index >= nodes.length - 1) { showNotification("Escolha um nó no meio do caminho para dividir."); selectShape(shape); return; }
        const a = nodes.slice(0, index + 1).map(function(n) { return clone(n); });
        const b = nodes.slice(index).map(function(n) { return clone(n); });
        a[a.length - 1].o = null; a[a.length - 1].smooth = false;
        b[0].i = null; b[0].smooth = false;
        parts = [a, b];
    }
    const created = parts.map(function(list) {
        const opts = Object.assign({}, style);
        if (!opts.strokeWidth) { opts.strokeWidth = 3; opts.strokeColor = opts.color; }
        opts.fillNone = true;
        const made = createPathShapeFromPixels({ closed: false, nodes: list }, opts);
        copyPathAppearance(shape, made);
        return made;
    });
    shape.remove();
    normalizeLayers();
    setExtraSelection(created);
    recordHistory();
    showNotification("Caminho dividido em " + created.length + (created.length === 1 ? " parte aberta." : " partes."));
}

// Une dois caminhos abertos ligando as extremidades mais próximas.
function joinSelectedPaths() {
    const list = selectionInOrder().filter(function(s) { return s.dataset.type === "path" && !isLocked(s); });
    if (list.length !== 2) { showNotification("Selecione exatamente 2 caminhos para unir."); return; }
    const a = pathToCanvasPixels(list[0]), b = pathToCanvasPixels(list[1]);
    if (a.closed || b.closed || a.sub || b.sub) { showNotification("Só é possível unir caminhos abertos, sem furos."); return; }
    const rev = function(nodes) { return nodes.slice().reverse().map(function(n) { return Object.assign({}, n, { i: n.o, o: n.i }); }); };
    let best = null;
    [[false, false], [false, true], [true, false], [true, true]].forEach(function(flags) {
        const first = flags[0] ? rev(a.nodes) : a.nodes, second = flags[1] ? rev(b.nodes) : b.nodes;
        const e = first[first.length - 1], s = second[0];
        const d = Math.hypot(e.x - s.x, e.y - s.y);
        if (!best || d < best.d) best = { d: d, first: first, second: second };
    });
    const joinedNodes = best.first.map(function(n) { return Object.assign({}, n); });
    const second = best.second.map(function(n) { return Object.assign({}, n); });
    const tail = joinedNodes[joinedNodes.length - 1];
    const gap = best.d;
    if (gap < 0.75) { tail.o = second[0].o; tail.smooth = false; second.shift(); }
    const style = pathStyleOptions(list[1]);
    const base = pathStyleOptions(list[0]);
    const opts = Object.assign({}, base);
    const made = createPathShapeFromPixels({ closed: false, nodes: joinedNodes.concat(second) }, opts);
    copyPathAppearance(list[0], made);
    list.forEach(function(s) { s.remove(); });
    normalizeLayers();
    selectShape(made);
    recordHistory();
    showNotification(gap < 0.75 ? "Caminhos unidos." : "Caminhos unidos por uma reta de " + Math.round(gap) + " px entre as pontas.");
}

// Continua um caminho aberto: reabre a ferramenta Bézier a partir da última ponta.
function continueSelectedPath() {
    const shape = selectedShape;
    if (!shape || shape.dataset.type !== "path" || isLocked(shape)) { showNotification("Selecione um caminho aberto para continuar."); return; }
    const px = pathToCanvasPixels(shape);
    if (px.closed) { showNotification("Este caminho está fechado: desmarque \"Fechar caminho\" para continuar."); return; }
    exitVectorEdit();
    setActiveRailTool("pen");
    startPen();
    penState.nodes = px.nodes.map(function(n) { return Object.assign({}, n); });
    penState.nodes[penState.nodes.length - 1].o = null;
    penState.continueOf = shape;
    renderPenOverlay();
    showNotification("Continuando o caminho: clique para adicionar pontos; Enter conclui.", 4000);
}

function roundCorners(radius, onlySelected) {
    if (!vectorEdit) return;
    const w = vectorEdit.shape.offsetWidth, h = vectorEdit.shape.offsetHeight;
    const px = localPixelsOf(vectorEdit.path, w, h);
    const nodes = px.nodes;
    const n = nodes.length;
    const result = [];
    let changed = 0;
    nodes.forEach(function(node, index) {
        const isEnd = !px.closed && (index === 0 || index === n - 1);
        const prev = nodes[(index - 1 + n) % n], next = nodes[(index + 1) % n];
        const eligible = !isEnd && !node.smooth && !node.i && !node.o && !prev.o && !next.i && (!onlySelected || vectorEdit.sel === index);
        if (!eligible) { result.push(Object.assign({}, node)); return; }
        const toPrev = vNorm([prev.x - node.x, prev.y - node.y]), toNext = vNorm([next.x - node.x, next.y - node.y]);
        const cosTheta = Math.max(-1, Math.min(1, vDot(toPrev, toNext)));
        const theta = Math.acos(cosTheta);
        if (theta < 0.05 || theta > Math.PI - 0.05) { result.push(Object.assign({}, node)); return; }
        const lenPrev = Math.hypot(prev.x - node.x, prev.y - node.y), lenNext = Math.hypot(next.x - node.x, next.y - node.y);
        const share = onlySelected ? 1 : 0.5;
        const dist = Math.min(radius / Math.tan(theta / 2), lenPrev * share, lenNext * share);
        const realRadius = dist * Math.tan(theta / 2);
        const turn = Math.PI - theta;
        const handle = (4 / 3) * Math.tan(turn / 4) * realRadius;
        const p1 = [node.x + toPrev[0] * dist, node.y + toPrev[1] * dist];
        const p2 = [node.x + toNext[0] * dist, node.y + toNext[1] * dist];
        result.push({ x: p1[0], y: p1[1], i: null, o: [-toPrev[0] * handle, -toPrev[1] * handle], smooth: false, sym: false });
        result.push({ x: p2[0], y: p2[1], i: [-toNext[0] * handle, -toNext[1] * handle], o: null, smooth: false, sym: false });
        changed++;
    });
    if (!changed) { showNotification("Nenhum canto reto para arredondar (cantos com alças ou pontas de linhas aberta não são alterados)."); return; }
    vectorEdit.path = normalizedOf({ closed: px.closed, nodes: result, sub: px.sub }, w, h);
    vectorEdit.sel = null;
    commitVectorPath();
    showNotification(changed + (changed === 1 ? " canto arredondado." : " cantos arredondados."));
}

async function askRoundCorners() {
    if (!vectorEdit) return;
    const answer = await studioPrompt({
        title: "Arredondar cantos",
        message: vectorEdit.sel !== null ? "Arredonda o nó selecionado." : "Arredonda todos os cantos retos do caminho.",
        input: { label: "Raio (px)", value: "16", maxLength: 5, requiredMessage: "Informe o raio em pixels." },
        confirmText: "Arredondar"
    });
    if (answer === null) return;
    const radius = Number(String(answer).replace(",", "."));
    if (!isFinite(radius) || radius <= 0 || radius > 1000) { showNotification("Use um raio entre 1 e 1000 px."); return; }
    roundCorners(radius, vectorEdit.sel !== null);
}

function simplifyEditedPath(tolerance) {
    if (!vectorEdit) return;
    const w = vectorEdit.shape.offsetWidth, h = vectorEdit.shape.offsetHeight;
    const px = localPixelsOf(vectorEdit.path, w, h);
    const before = px.nodes.length;
    const flat = flattenPath(px, 24);
    const pts = px.closed ? flat.points.concat([flat.points[0]]) : flat.points;
    const fitted = fitPolyline(pts, px.closed, tolerance, 35);
    if (!fitted.nodes.length || fitted.nodes.length >= before) { showNotification("O caminho já é simples (" + before + " nós)."); return; }
    vectorEdit.path = normalizedOf({ closed: fitted.closed, nodes: fitted.nodes, sub: px.sub }, w, h);
    vectorEdit.sel = null;
    commitVectorPath();
    showNotification("Simplificado: " + before + " → " + fitted.nodes.length + " nós.");
}

// Converte retângulo, quadrado, círculo/elipse e hexágono em caminho editável (mesma aparência).
function convertShapeToPath(shape) {
    const kappa = 0.5522847498;
    const type = shape.dataset.type;
        let nodes = null;
        const w = shape.offsetWidth, h = shape.offsetHeight;
        const rot = function(x, y) { const a = (Number(shape.dataset.rotation) || 0) * Math.PI / 180; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; };
        const cx = parseFloat(shape.style.left) || 0, cy = parseFloat(shape.style.top) || 0;
        const sx = shape.dataset.flipX === "true" ? -1 : 1, sy = shape.dataset.flipY === "true" ? -1 : 1;
        const P = function(lx, ly) { const r = rot(lx * sx, ly * sy); return [cx + r[0], cy + r[1]]; };
        const V = function(dx, dy) { return rot(dx * sx, dy * sy); };
        const corner = function(lx, ly) { const p = P(lx, ly); return { x: p[0], y: p[1], i: null, o: null, smooth: false }; };
        if (type === "rectangle" || type === "square") {
            nodes = [corner(-w / 2, -h / 2), corner(w / 2, -h / 2), corner(w / 2, h / 2), corner(-w / 2, h / 2)];
        } else if (type === "hexagon") {
            nodes = [[-.25, -.5], [.25, -.5], [.5, 0], [.25, .5], [-.25, .5], [-.5, 0]].map(function(q) { return corner(q[0] * w, q[1] * h); });
        } else if (type === "circle") {
            const a = w / 2, b = h / 2;
            const smoothNode = function(lx, ly, ix, iy, ox, oy) {
                const p = P(lx, ly);
                return { x: p[0], y: p[1], i: V(ix, iy), o: V(ox, oy), smooth: true };
            };
            nodes = [
                smoothNode(0, -b, -a * kappa, 0, a * kappa, 0),
                smoothNode(a, 0, 0, -b * kappa, 0, b * kappa),
                smoothNode(0, b, a * kappa, 0, -a * kappa, 0),
                smoothNode(-a, 0, 0, b * kappa, 0, -b * kappa)
            ];
        }
        if (!nodes) return null;
        const style = { color: shape.dataset.color || "#6633ff", fillNone: false, strokeWidth: 0, strokeColor: "#000000", silent: true };
        const path = createPathShapeFromPixels({ closed: true, nodes: nodes }, style);
        path.style.zIndex = shape.style.zIndex;
        path.dataset.layer = shape.dataset.layer;
        copyPathAppearance(shape, path);
        shape.replaceWith(path);
        return path;
}

function convertSelectionToPath() {
    const list = selectionInOrder().filter(function(s) { return !isLocked(s); });
    const made = [];
    let skipped = 0;
    list.forEach(function(shape) {
        const path = convertShapeToPath(shape);
        if (!path) { skipped++; return; }
        made.push(path);
    });
    if (!made.length) { showNotification("Só retângulo, quadrado, círculo e hexágono viram caminho (estrela, seta, texto e imagem não)."); return; }
    normalizeLayers();
    setExtraSelection(made);
    recordHistory();
    showNotification(made.length + (made.length === 1 ? " elemento convertido em caminho editável." : " elementos convertidos em caminho editável.") + (skipped ? " " + skipped + " não suportado(s) foram mantidos." : ""));
}

document.getElementById("nodeCorner").addEventListener("click", function() { setSelectedNodeType("corner"); });
document.getElementById("nodeSmooth").addEventListener("click", function() { setSelectedNodeType("smooth"); });
document.getElementById("nodeSymmetric").addEventListener("click", function() { setSelectedNodeType("symmetric"); });
document.getElementById("nodeSplit").addEventListener("click", splitPathAtSelectedNode);
document.getElementById("nodeDelete").addEventListener("click", deleteSelectedNode);
document.getElementById("nodeRound").addEventListener("click", askRoundCorners);
document.getElementById("nodeSimplify").addEventListener("click", function() { simplifyEditedPath(2); });
document.getElementById("pathContinue").addEventListener("click", continueSelectedPath);

// ----- Lápis (desenho livre com suavização) e Borracha de contornos -----
let freeTool = null;      // "pencil" | "eraser" | null
let freeStroke = null;    // { points, shape?, pointerId }
const pencilSmoothInput = document.getElementById("pencilSmooth");
(function loadPencilPreference() {
    try { const saved = localStorage.getItem("studioDesignPencil"); if (saved && pencilSmoothInput) pencilSmoothInput.value = String(Math.max(1, Math.min(20, Number(saved) || 4))); } catch (error) { /* sem preferência */ }
})();
if (pencilSmoothInput) pencilSmoothInput.addEventListener("input", function() { try { localStorage.setItem("studioDesignPencil", pencilSmoothInput.value); } catch (error) { /* ignorar */ } });

function setFreeTool(tool) {
    freeTool = tool;
    freeStroke = null;
    if (tool) {
        if (typeof penState !== "undefined" && penState) cancelPen();
        exitVectorEdit();
        selectShape(null);
        canvas.style.cursor = "crosshair";
        showNotification(tool === "pencil"
            ? "Lápis: arraste para desenhar; a suavização fica ao lado da grade. Esc volta à seleção."
            : "Borracha: arraste sobre contornos para apagar partes, ou clique num objeto (ele fica destacado) para apagá-lo inteiro. Esc volta à seleção.", 5500);
    } else if (!penState) {
        canvas.style.cursor = "";
        if (vectorOverlay) clearVectorOverlay();
    }
}

document.querySelectorAll("[data-editor-tool]").forEach(function(button) {
    button.addEventListener("click", function() {
        const tool = button.dataset.editorTool;
        setFreeTool(tool === "pencil" || tool === "eraser" ? tool : null);
        if (tool === "pencil" || tool === "eraser") setActiveRailTool(tool);
    });
});

function canvasPointOf(event) {
    const rect = canvas.getBoundingClientRect();
    const zoom = overlayZoom();
    return [(event.clientX - rect.left) / zoom, (event.clientY - rect.top) / zoom];
}

function eraserRadius() { return 10; }

function renderFreeOverlay() {
    const overlay = ensureVectorOverlay();
    overlay.innerHTML = "";
    if (!freeStroke) return;
    const unit = 1 / overlayZoom();
    const pts = freeStroke.points;
    if (freeTool === "pencil" && pts.length > 1) {
        overlay.appendChild(svgElement("polyline", {
            points: pts.map(function(p) { return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join(" "),
            fill: "none", stroke: "#E9A33B", "stroke-width": 2 * unit, "stroke-linecap": "round", "stroke-linejoin": "round", "pointer-events": "none"
        }));
    }
    if (freeTool === "eraser" && pts.length) {
        const last = pts[pts.length - 1];
        overlay.appendChild(svgElement("circle", { cx: last[0], cy: last[1], r: eraserRadius(), fill: "#E9A33B22", stroke: "#E9A33B", "stroke-width": unit, "pointer-events": "none" }));
    }
}

canvas.addEventListener("pointerdown", function(event) {
    if (!freeTool || event.button !== 0) return;
    if (event.target.closest && event.target.closest("[data-resize], .resize-handle, .rotate-handle")) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    freeStroke = { points: [canvasPointOf(event)], pointerId: event.pointerId };
    try { canvas.setPointerCapture(event.pointerId); } catch (error) { /* ignorar */ }
    renderFreeOverlay();
}, true);

canvas.addEventListener("pointermove", function(event) {
    if (!freeTool || !freeStroke) return;
    const p = canvasPointOf(event);
    const last = freeStroke.points[freeStroke.points.length - 1];
    if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 1.5) return;
    freeStroke.points.push(p);
    renderFreeOverlay();
}, true);

function finishFreeStroke() {
    if (!freeStroke) return;
    const stroke = freeStroke;
    freeStroke = null;
    suppressCanvasClick = true; // o "click" que sucede o soltar do mouse não deve selecionar nada
    setTimeout(function() { suppressCanvasClick = false; }, 0);
    if (vectorOverlay) clearVectorOverlay();
    if (freeTool === "pencil") commitPencilStroke(stroke.points);
    else if (freeTool === "eraser") {
        if (strokeLength(stroke.points) < 4) eraseObjectAt(stroke.points[0]); // clique: apaga o objeto inteiro
        else eraseAlong(stroke.points);              // arraste: apaga só as partes tocadas
    }
}
canvas.addEventListener("pointerup", function() { if (freeTool) finishFreeStroke(); }, true);
canvas.addEventListener("pointercancel", function() { freeStroke = null; if (vectorOverlay) clearVectorOverlay(); }, true);

function commitPencilStroke(points) {
    if (points.length < 3) { showNotification("Traço curto demais: arraste um pouco mais."); return; }
    const smooth = Math.max(1, Math.min(20, Number(pencilSmoothInput ? pencilSmoothInput.value : 4) || 4));
    // reamostra em passos de 2 px para estabilizar a detecção de cantos e o ajuste
    const dense = [points[0]];
    points.slice(1).forEach(function(p) { const l = dense[dense.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) >= 2) dense.push(p); });
    if (dense.length < 3) { showNotification("Traço curto demais: arraste um pouco mais."); return; }
    const fitted = fitPolyline(dense, false, smooth * 0.8, 75);
    if (fitted.nodes.length < 2) return;
    const shape = createPathShapeFromPixels(fitted, { color: logoColor.value, fillNone: true, strokeWidth: 4, strokeColor: logoColor.value });
    selectShape(null); // desenho contínuo: as alças do traço anterior não atrapalham o próximo
    showNotification("Traço criado com " + fitted.nodes.length + " nós. Use \"Editar nós\" para refinar.");
    return shape;
}

// Pontos densos (≈3 px) ao longo de um caminho em pixels, incluindo trechos retos.
function flattenDense(path, spacing) {
    const points = [];
    pathSegments(path).forEach(function(pair, s) {
        const a = path.nodes[pair[0]], b = path.nodes[pair[1]];
        const c = segmentControls(a, b);
        const approx = Math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1]) + Math.hypot(c[2][0] - c[1][0], c[2][1] - c[1][1]) + Math.hypot(c[3][0] - c[2][0], c[3][1] - c[2][1]);
        const steps = Math.max(2, Math.min(600, Math.ceil(approx / spacing)));
        for (let k = (s === 0 ? 0 : 1); k <= steps; k++) points.push(bezierPoint(c[0], c[1], c[2], c[3], k / steps));
    });
    return points;
}

// ----- Borracha: clique apaga o objeto inteiro (destaca o alvo antes) -----
function strokeLength(points) {
    let total = 0;
    for (let i = 1; i < points.length; i++) total += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    return total;
}

// Alvo do clique: primeiro, o traço/linha mais próximo dentro da tolerância; senão, o elemento mais alto sob o ponto.
// Escolhe sempre UM só objeto, para não apagar vizinhos por engano.
function eraserCandidateAt(point) {
    const tolerance = Math.max(5, 8 / overlayZoom());
    const shapes = getOrderedShapes().filter(function(s) { return s.dataset.hidden !== "true"; }).reverse(); // de cima para baixo
    let bestStroke = null, bestDistance = Infinity, topBox = null;
    shapes.forEach(function(shape) {
        const filled = shape.dataset.fillNone !== "true";
        if (shape.dataset.type === "path") {
            const dense = flattenDense(pathToCanvasPixels(shape), 3);
            if (!dense.length) return;
            const reach = tolerance + (parseFloat(shape.dataset.strokeWidth) || 0) / 2;
            let distance = Infinity;
            dense.forEach(function(q) { distance = Math.min(distance, Math.hypot(q[0] - point[0], q[1] - point[1])); });
            if (!filled) {
                if (distance <= reach && distance < bestDistance) { bestStroke = shape; bestDistance = distance; }
                return;
            }
            let inside = false;
            for (let i = 0, j = dense.length - 1; i < dense.length; j = i++) {
                if (((dense[i][1] > point[1]) !== (dense[j][1] > point[1])) && (point[0] < (dense[j][0] - dense[i][0]) * (point[1] - dense[i][1]) / (dense[j][1] - dense[i][1]) + dense[i][0])) inside = !inside;
            }
            if ((inside || distance <= reach) && !topBox) topBox = shape;
            return;
        }
        const cx = parseFloat(shape.style.left) || 0, cy = parseFloat(shape.style.top) || 0;
        const rad = -(Number(shape.dataset.rotation) || 0) * Math.PI / 180;
        const dx = point[0] - cx, dy = point[1] - cy;
        const lx = dx * Math.cos(rad) - dy * Math.sin(rad), ly = dx * Math.sin(rad) + dy * Math.cos(rad);
        const thin = shape.dataset.type === "line";
        const pad = thin ? tolerance : 0;
        if (Math.abs(lx) <= shape.offsetWidth / 2 + pad && Math.abs(ly) <= shape.offsetHeight / 2 + pad && !topBox) topBox = shape;
    });
    return bestStroke || topBox;
}

function eraserHighlight(shape) {
    const overlay = ensureVectorOverlay();
    overlay.innerHTML = "";
    if (!shape) return;
    const unit = 1 / overlayZoom();
    const style = { fill: "#ff5a6a22", stroke: "#ff5a6a", "stroke-width": 2 * unit, "stroke-dasharray": (6 * unit) + " " + (4 * unit), "pointer-events": "none", "stroke-linejoin": "round" };
    if (shape.dataset.type === "path") {
        const dense = flattenDense(pathToCanvasPixels(shape), 3);
        overlay.appendChild(svgElement("polyline", Object.assign({}, style, { fill: "none", points: dense.map(function(q) { return q[0].toFixed(1) + "," + q[1].toFixed(1); }).join(" ") })));
        return;
    }
    const cx = parseFloat(shape.style.left) || 0, cy = parseFloat(shape.style.top) || 0;
    const w = shape.offsetWidth, h = shape.offsetHeight, r = (Number(shape.dataset.rotation) || 0) * Math.PI / 180;
    const corners = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(function(q) {
        return (cx + q[0] * Math.cos(r) - q[1] * Math.sin(r)).toFixed(1) + "," + (cy + q[0] * Math.sin(r) + q[1] * Math.cos(r)).toFixed(1);
    });
    overlay.appendChild(svgElement("polygon", Object.assign({}, style, { points: corners.join(" ") })));
}

function eraseObjectAt(point) {
    const shape = eraserCandidateAt(point);
    if (vectorOverlay) clearVectorOverlay();
    if (!shape) { showNotification("Nada para apagar aí. Clique sobre um objeto ou arraste para apagar partes de um contorno."); return; }
    if (isLocked(shape)) { showNotification("Esse elemento está travado. Destrave-o para apagar."); return; }
    if (selectedShape === shape || getSelectedShapes().indexOf(shape) !== -1) selectShape(null);
    shape.remove();
    normalizeLayers();
    renderLayers();
    recordHistory();
    showNotification("Objeto apagado. Ctrl+Z desfaz.", 3000);
}

canvas.addEventListener("pointermove", function(event) {
    if (freeTool !== "eraser" || freeStroke || event.buttons) return;
    eraserHighlight(eraserCandidateAt(canvasPointOf(event)));
}, true);
canvas.addEventListener("pointerleave", function() { if (freeTool === "eraser" && !freeStroke && vectorOverlay) clearVectorOverlay(); });

function eraseAlong(trail) {
    const radius = eraserRadius();
    // trilha densa do ponteiro
    const dense = [];
    trail.forEach(function(p, k) {
        if (k === 0) { dense.push(p); return; }
        const prev = trail[k - 1];
        const steps = Math.max(1, Math.ceil(Math.hypot(p[0] - prev[0], p[1] - prev[1]) / (radius / 2)));
        for (let m = 1; m <= steps; m++) dense.push([prev[0] + (p[0] - prev[0]) * m / steps, prev[1] + (p[1] - prev[1]) * m / steps]);
    });
    const hit = function(q, slack) { return dense.some(function(d) { return Math.hypot(q[0] - d[0], q[1] - d[1]) <= radius + slack; }); };
    const targets = getOrderedShapes().filter(function(s) { return s.dataset.type === "path" && !isLocked(s) && s.dataset.hidden !== "true"; });
    let touchedFilled = 0, changed = 0;
    const created = [];
    targets.forEach(function(shape) {
        const px = pathToCanvasPixels(shape);
        const filled = shape.dataset.fillNone !== "true";
        const stroke = (parseFloat(shape.dataset.strokeWidth) || 0) / 2;
        const pts = flattenDense(px, 3);
        if (!pts.length) return;
        const erased = pts.map(function(q) { return hit(q, stroke); });
        if (!erased.some(Boolean)) return;
        if (filled) { touchedFilled++; return; }
        changed++;
        // trechos que sobram
        let runs = [], current = [];
        pts.forEach(function(q, k) { if (erased[k]) { if (current.length) runs.push(current); current = []; } else current.push(q); });
        if (current.length) runs.push(current);
        if (px.closed && runs.length > 1 && !erased[0] && !erased[erased.length - 1]) { const first = runs.shift(); runs[runs.length - 1] = runs[runs.length - 1].concat(first); }
        runs = runs.filter(function(run) { return run.length >= 2; });
        const options = Object.assign(pathStyleOptions(shape), { fillNone: true, silent: true });
        runs.forEach(function(run) {
            const fitted = fitPolyline(run, false, 0.6, 40);
            if (fitted.nodes.length < 2) return;
            const made = createPathShapeFromPixels(fitted, options);
            copyPathAppearance(shape, made);
            made.dataset.layer = shape.dataset.layer;
            shape.parentNode.insertBefore(made, shape);
            created.push(made);
        });
        shape.remove();
    });
    if (!changed) {
        showNotification(touchedFilled ? "A borracha só apaga contornos (caminhos sem preenchimento). Para formas preenchidas use Subtrair." : "Nada para apagar neste traço.");
        return;
    }
    normalizeLayers();
    recordHistory();
    showNotification(created.length ? "Parte do contorno apagada." : "Contorno apagado.");
}

document.addEventListener("keydown", function(event) {
    if (event.ctrlKey || event.metaKey || event.altKey || editorView.hidden || document.querySelector(".studio-dialog") || isTextEditing(event.target)) return;
    if (penState) return;
    const key = event.key.toLowerCase();
    if (key === "n" || key === "e") {
        event.preventDefault();
        const button = document.querySelector('[data-editor-tool="' + (key === "n" ? "pencil" : "eraser") + '"]');
        if (button) button.click();
    }
    if (event.key === "Escape" && freeTool) { setFreeTool(null); setActiveRailTool("select"); }
});

// ----- Operações booleanas entre formas (Etapa 12) -----
// Método: cada forma é renderizada pela própria exportação SVG (só o canal alfa importa), as máscaras são combinadas
// e o contorno resultante é rastreado e reajustado a curvas de Bézier. O resultado é vetorial e editável, mas é uma
// aproximação do cálculo exato (precisão típica de ~0,3 a 0,8 px).
let booleanBusy = false;
const BOOLEAN_TYPES = ["rectangle", "square", "circle", "hexagon", "star", "arrow", "path"];

function renderOperandMask(shape, bounds, scale, width, height) {
    const all = getOrderedShapes();
    const saved = all.map(function(s) { return [s, s.dataset.hidden, s.style.opacity, s.dataset.shadow]; });
    const savedLogo = logoPreview.style.display;
    const savedBackground = transparentBackground.checked;
    try {
        all.forEach(function(s) {
            if (s === shape) { s.style.opacity = ""; delete s.dataset.shadow; delete s.dataset.hidden; }
            else s.dataset.hidden = "true";
        });
        logoPreview.style.display = "none";
        transparentBackground.checked = true;
        let svg = createSVG();
        const bw = bounds.right - bounds.left, bh = bounds.bottom - bounds.top;
        svg = svg.replace(/<svg([\s\S]*?)>/, function(match, attrs) {
            const cleaned = attrs.replace(/\swidth="[^"]*"/, "").replace(/\sheight="[^"]*"/, "").replace(/\sviewBox="[^"]*"/, "");
            return '<svg' + cleaned + ' width="' + width + '" height="' + height + '" viewBox="' + bounds.left + " " + bounds.top + " " + bw + " " + bh + '">';
        });
        return svg;
    } finally {
        saved.forEach(function(entry) {
            const s = entry[0];
            if (entry[1] === undefined) delete s.dataset.hidden; else s.dataset.hidden = entry[1];
            s.style.opacity = entry[2] || "";
            if (entry[3] === undefined) delete s.dataset.shadow; else s.dataset.shadow = entry[3];
        });
        logoPreview.style.display = savedLogo;
        transparentBackground.checked = savedBackground;
    }
}

function loadSvgImage(svg) {
    return new Promise(function(resolve, reject) {
        const image = new Image();
        image.onload = function() { resolve(image); };
        image.onerror = function() { reject(new Error("render")); };
        image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    });
}

async function buildOperandMasks(shapes, bounds, scale) {
    const width = Math.max(1, Math.ceil((bounds.right - bounds.left) * scale));
    const height = Math.max(1, Math.ceil((bounds.bottom - bounds.top) * scale));
    const masks = [];
    for (let k = 0; k < shapes.length; k++) {
        const svg = renderOperandMask(shapes[k], bounds, scale, width, height);
        const image = await loadSvgImage(svg);
        const surface = document.createElement("canvas");
        surface.width = width; surface.height = height;
        const context = surface.getContext("2d", { willReadFrequently: true });
        context.drawImage(image, 0, 0, width, height);
        const data = context.getImageData(0, 0, width, height).data;
        const mask = new Uint8Array(width * height);
        for (let i = 0, p = 3; i < mask.length; i++, p += 4) mask[i] = data[p] > 24 ? 1 : 0;
        masks.push(mask);
    }
    return { masks: masks, width: width, height: height };
}

// Contornos da máscara: laços orientados (externos > 0, furos < 0 pela área com sinal).
function traceMaskLoops(mask, w, h) {
    const sx = [], sy = [], ex = [], ey = [];
    const starts = new Map();
    const key = function(x, y) { return y * (w + 1) + x; };
    const add = function(x0, y0, x1, y1) {
        const id = sx.length;
        sx.push(x0); sy.push(y0); ex.push(x1); ey.push(y1);
        const k = key(x0, y0);
        const list = starts.get(k);
        if (list) list.push(id); else starts.set(k, [id]);
    };
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            if (!mask[y * w + x]) continue;
            if (y === 0 || !mask[(y - 1) * w + x]) add(x, y, x + 1, y);
            if (x === w - 1 || !mask[y * w + x + 1]) add(x + 1, y, x + 1, y + 1);
            if (y === h - 1 || !mask[(y + 1) * w + x]) add(x + 1, y + 1, x, y + 1);
            if (x === 0 || !mask[y * w + x - 1]) add(x, y + 1, x, y);
        }
    }
    const used = new Uint8Array(sx.length);
    const loops = [];
    for (let first = 0; first < sx.length; first++) {
        if (used[first]) continue;
        const pts = [];
        let id = first;
        let guard = 0;
        while (id !== -1 && !used[id] && guard++ < 5000000) {
            used[id] = 1;
            pts.push([sx[id], sy[id]]);
            const list = starts.get(key(ex[id], ey[id])) || [];
            const open = list.filter(function(c) { return !used[c]; });
            if (!open.length) { id = -1; break; }
            if (open.length === 1) { id = open[0]; continue; }
            const dx = ex[id] - sx[id], dy = ey[id] - sy[id];
            let best = open[0], bestCross = Infinity;
            open.forEach(function(c) {
                const cross = dx * (ey[c] - sy[c]) - dy * (ex[c] - sx[c]);
                if (cross < bestCross) { bestCross = cross; best = c; }
            });
            id = best;
        }
        if (pts.length < 4) continue;
        // remove vértices colineares
        const compact = [];
        for (let i = 0; i < pts.length; i++) {
            const a = pts[(i - 1 + pts.length) % pts.length], b = pts[i], c = pts[(i + 1) % pts.length];
            if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) !== 0) compact.push(b);
        }
        if (compact.length < 3) continue;
        let area = 0;
        for (let i = 0; i < compact.length; i++) {
            const a = compact[i], b = compact[(i + 1) % compact.length];
            area += a[0] * b[1] - b[0] * a[1];
        }
        loops.push({ points: compact, area: area / 2 });
    }
    return loops;
}

function pointInPolygon(pt, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
        if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
}

// Máscara -> lista de regiões { outer, holes } em pixels da prancheta.
function maskToRegions(mask, w, h, originX, originY, scale) {
    const loops = traceMaskLoops(mask, w, h);
    const minArea = 3 * scale * scale; // descarta ruído < 3 px² da prancheta
    const toCanvas = function(loop) { return loop.points.map(function(p) { return [originX + p[0] / scale, originY + p[1] / scale]; }); };
    const outers = loops.filter(function(l) { return l.area > minArea; }).map(function(l) { return { pts: toCanvas(l), area: l.area, holes: [] }; });
    loops.filter(function(l) { return l.area < -minArea; }).forEach(function(l) {
        const pts = toCanvas(l);
        let owner = null;
        outers.forEach(function(o) { if (pointInPolygon(pts[0], o.pts) && (!owner || o.area < owner.area)) owner = o; });
        if (owner) owner.holes.push(pts);
    });
    return outers;
}

function polygonToPath(points) {
    // densifica os lados longos: o ajuste de curvas mede o erro nos pontos, então eles precisam estar próximos
    const dense = [];
    points.forEach(function(p, k) {
        const q = points[(k + 1) % points.length];
        const steps = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.75));
        for (let m = 0; m < steps; m++) dense.push([p[0] + (q[0] - p[0]) * m / steps, p[1] + (q[1] - p[1]) * m / steps]);
    });
    return fitPolyline(dense.concat([dense[0]]), true, 0.55, 50, 0.5);
}

async function booleanOperation(op) {
    if (booleanBusy) return;
    const all = selectionInOrder().filter(function(s) { return !isLocked(s); });
    const ok = all.filter(function(s) { return BOOLEAN_TYPES.indexOf(s.dataset.type) !== -1 && !(s.dataset.type === "path" && s.dataset.fillNone === "true"); });
    if (all.length < 2 || ok.length !== all.length) {
        showNotification(all.length < 2 ? "Selecione pelo menos 2 formas (Shift+clique)." : "Operações de forma funcionam com formas preenchidas e caminhos (não com texto, imagem, linha ou contorno sem preenchimento).");
        return;
    }
    booleanBusy = true;
    try {
        const bounds = getSelectionBounds(ok);
        const diagonal = Math.max(...ok.map(function(s) { return Math.hypot(s.offsetWidth, s.offsetHeight) / 2; }));
        const pad = 8;
        const box = { left: Math.floor(bounds.left - diagonal * 0.0 - pad), top: Math.floor(bounds.top - pad), right: Math.ceil(bounds.right + pad), bottom: Math.ceil(bounds.bottom + pad) };
        // formas giradas podem ultrapassar o retângulo sem rotação
        ok.forEach(function(s) {
            const half = Math.hypot(s.offsetWidth, s.offsetHeight) / 2;
            const cx = parseFloat(s.style.left) || 0, cy = parseFloat(s.style.top) || 0;
            box.left = Math.min(box.left, Math.floor(cx - half - pad)); box.right = Math.max(box.right, Math.ceil(cx + half + pad));
            box.top = Math.min(box.top, Math.floor(cy - half - pad)); box.bottom = Math.max(box.bottom, Math.ceil(cy + half + pad));
        });
        const longest = Math.max(box.right - box.left, box.bottom - box.top);
        const scale = Math.max(0.5, Math.min(4, 3000 / longest));
        const data = await buildOperandMasks(ok, box, scale);
        const w = data.width, h = data.height, n = w * h;
        const count = ok.length;
        const base = op === "subtract" ? ok[0] : ok[count - 1];
        const results = []; // { mask, source }
        const combine = function(test) { const m = new Uint8Array(n); for (let i = 0; i < n; i++) m[i] = test(i) ? 1 : 0; return m; };
        if (op === "union") results.push({ mask: combine(function(i) { return data.masks.some(function(m) { return m[i]; }); }), source: base });
        else if (op === "intersect") results.push({ mask: combine(function(i) { return data.masks.every(function(m) { return m[i]; }); }), source: base });
        else if (op === "subtract") results.push({ mask: combine(function(i) { if (!data.masks[0][i]) return false; for (let k = 1; k < count; k++) if (data.masks[k][i]) return false; return true; }), source: base });
        else if (op === "exclude") results.push({ mask: combine(function(i) { let c = 0; for (let k = 0; k < count; k++) c += data.masks[k][i]; return c % 2 === 1; }), source: base });
        else if (op === "crop") {
            const top = data.masks[count - 1];
            for (let k = 0; k < count - 1; k++) results.push({ mask: combine(function(i) { return data.masks[k][i] && top[i]; }), source: ok[k] });
        } else if (op === "divide") {
            const sig = new Uint32Array(n);
            for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < count && k < 31; k++) if (data.masks[k][i]) s |= (1 << k); sig[i] = s; }
            const seen = new Uint8Array(n);
            const stack = [];
            for (let start = 0; start < n; start++) {
                if (seen[start] || !sig[start]) continue;
                const value = sig[start];
                const cells = [];
                let minX = w, minY = h, maxX = 0, maxY = 0;
                stack.push(start); seen[start] = 1;
                while (stack.length) {
                    const cell = stack.pop();
                    cells.push(cell);
                    const x = cell % w, y = (cell - x) / w;
                    if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
                    if (x > 0 && !seen[cell - 1] && sig[cell - 1] === value) { seen[cell - 1] = 1; stack.push(cell - 1); }
                    if (x < w - 1 && !seen[cell + 1] && sig[cell + 1] === value) { seen[cell + 1] = 1; stack.push(cell + 1); }
                    if (y > 0 && !seen[cell - w] && sig[cell - w] === value) { seen[cell - w] = 1; stack.push(cell - w); }
                    if (y < h - 1 && !seen[cell + w] && sig[cell + w] === value) { seen[cell + w] = 1; stack.push(cell + w); }
                }
                if (cells.length < 6 * scale * scale) continue;
                let topIndex = 0;
                for (let k = 0; k < count && k < 31; k++) if (value & (1 << k)) topIndex = k;
                const cw = maxX - minX + 1, ch = maxY - minY + 1;
                const local = new Uint8Array(cw * ch);
                cells.forEach(function(cell) { const x = cell % w, y = (cell - x) / w; local[(y - minY) * cw + (x - minX)] = 1; });
                results.push({ mask: local, source: ok[topIndex], w: cw, h: ch, ox: minX, oy: minY });
                if (results.length > 150) break;
            }
        }
        const created = [];
        results.forEach(function(result) {
            const rw = result.w || w, rh = result.h || h;
            const regions = maskToRegions(result.mask, rw, rh, box.left + (result.ox || 0) / scale, box.top + (result.oy || 0) / scale, scale);
            regions.forEach(function(region) {
                const outer = polygonToPath(region.pts);
                if (outer.nodes.length < 2) return;
                outer.sub = region.holes.map(polygonToPath).filter(function(sub) { return sub.nodes.length > 1; });
                const source = result.source;
                const made = createPathShapeFromPixels(outer, {
                    color: source.dataset.color || "#6633ff", fillNone: false,
                    strokeWidth: source.dataset.type === "path" ? (parseFloat(source.dataset.strokeWidth) || 0) : 0,
                    strokeColor: source.dataset.strokeColor || "#000000", silent: true
                });
                if (source.dataset.type !== "star" && source.dataset.type !== "arrow") copyPathAppearance(source, made); else applyEffects(made);
                made.dataset.layer = String(Number(ok[count - 1].dataset.layer) || 2);
                created.push(made);
            });
        });
        if (!created.length) { showNotification("O resultado é vazio (as formas não se sobrepõem como a operação exige)."); return; }
        const anchor = ok[ok.length - 1];
        created.forEach(function(made) { anchor.parentNode.insertBefore(made, anchor); });
        ok.forEach(function(s) { s.remove(); });
        normalizeLayers();
        setExtraSelection(created);
        recordHistory();
        const names = { union: "União", subtract: "Subtração", intersect: "Interseção", exclude: "Exclusão", divide: "Divisão", crop: "Recorte" };
        showNotification(names[op] + " concluída: " + created.length + (created.length === 1 ? " forma editável" : " formas editáveis") + " (contorno aproximado por curvas).");
    } catch (error) {
        showNotification("Não foi possível calcular a operação: " + (error && error.message ? error.message : "erro"));
    } finally {
        booleanBusy = false;
    }
}

const BOOLEAN_BUTTONS = { booleanUnion: "union", booleanSubtract: "subtract", booleanIntersect: "intersect", booleanExclude: "exclude", booleanDivide: "divide", booleanCrop: "crop" };
Object.keys(BOOLEAN_BUTTONS).forEach(function(id) {
    document.getElementById(id).addEventListener("click", function() { booleanOperation(BOOLEAN_BUTTONS[id]); });
});

// ==========================================
// CONTORNOS (Etapa 14)
// ==========================================
// Retângulo, quadrado, círculo e hexágono guardam o contorno em "outline*"; caminhos usam "stroke*" (como antes).
// O contorno é independente do preenchimento e centralizado na borda (como em Illustrator/Inkscape).
const STROKE_TYPES = ["rectangle", "square", "circle", "hexagon", "path"];
const STROKE_FIELDS = ["Width", "Color", "Cap", "Join", "Dash", "Miter"];

function strokePrefix(shape) { return shape.dataset.type === "path" ? "stroke" : "outline"; }

function strokeSpec(shape) {
    const type = shape.dataset.type;
    if (STROKE_TYPES.indexOf(type) === -1) return null;
    const prefix = strokePrefix(shape);
    const data = shape.dataset;
    const width = parseFloat(data[prefix + "Width"]) || 0;
    if (width <= 0) return null;
    const isPath = type === "path";
    const cap = ["butt", "round", "square"].indexOf(data[prefix + "Cap"]) !== -1 ? data[prefix + "Cap"] : (isPath ? "round" : "butt");
    const join = ["miter", "round", "bevel"].indexOf(data[prefix + "Join"]) !== -1 ? data[prefix + "Join"] : (isPath ? "round" : "miter");
    const miter = Math.max(1, Math.min(20, Number(data[prefix + "Miter"]) || 4));
    return {
        width: width,
        color: HEX_COLOR.test(data[prefix + "Color"] || "") ? data[prefix + "Color"] : "#000000",
        cap: cap, join: join, miter: miter,
        dash: data[prefix + "Dash"] || ""
    };
}

// "dash" / "dot" seguem a espessura; qualquer outro texto é lista de números ("12 6").
function strokeDashArray(spec) {
    if (!spec || !spec.dash) return null;
    const w = spec.width;
    if (spec.dash === "dash") return [3 * w, 2 * w];
    if (spec.dash === "dot") return spec.cap === "round" ? [0.01, 2 * w] : [w, w];
    const parts = String(spec.dash).split(/[\s,;]+/).map(Number).filter(function(n) { return isFinite(n) && n > 0; });
    if (!parts.length || parts.length > 8) return null;
    return parts;
}

function parseDashText(text) {
    const parts = String(text).split(/[\s,;]+/).filter(Boolean).map(Number);
    if (!parts.length || parts.length > 8 || parts.some(function(n) { return !isFinite(n) || n <= 0 || n > 1000; })) return null;
    return parts.join(" ");
}

function applyStrokeAttrs(element, spec) {
    element.setAttribute("stroke", spec.color);
    element.setAttribute("stroke-width", String(spec.width));
    element.setAttribute("stroke-linejoin", spec.join);
    element.setAttribute("stroke-linecap", spec.cap);
    if (spec.join === "miter") element.setAttribute("stroke-miterlimit", String(spec.miter));
    const dash = strokeDashArray(spec);
    if (dash) element.setAttribute("stroke-dasharray", dash.map(function(n) { return Math.round(n * 1000) / 1000; }).join(" "));
}

// Parte do atributo usada na exportação: junção, ponta, mitra e tracejado.
function strokeExtraAttrs(spec) {
    if (!spec) return ' stroke-linejoin="round" stroke-linecap="round"';
    let text = ` stroke-linejoin="${spec.join}" stroke-linecap="${spec.cap}"`;
    if (spec.join === "miter" && spec.miter !== 4) text += ` stroke-miterlimit="${spec.miter}"`;
    const dash = strokeDashArray(spec);
    if (dash) text += ` stroke-dasharray="${dash.map(function(n) { return Math.round(n * 1000) / 1000; }).join(" ")}"`;
    return text;
}
function strokeOutlineAttrs(spec) {
    return spec ? ` stroke="${spec.color}" stroke-width="${spec.width}"` + strokeExtraAttrs(spec) : "";
}

// Contorno de retângulo/quadrado/círculo no editor: SVG por cima do elemento, em pixels reais.
function applyOutline(shape) {
    const previous = shape.querySelector(":scope > svg.outline-layer");
    if (previous) previous.remove();
    const type = shape.dataset.type;
    if (["rectangle", "square", "circle"].indexOf(type) === -1) return;
    const spec = strokeSpec(shape);
    if (!spec) return;
    const w = parseFloat(shape.style.width) || shape.offsetWidth || 1;
    const h = parseFloat(shape.style.height) || shape.offsetHeight || 1;
    shape._fxW = w;
    shape._fxH = h;
    if (fxObserver) fxObserver.observe(shape);
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "outline-layer");
    svg.setAttribute("viewBox", "0 0 " + w + " " + h);
    svg.setAttribute("preserveAspectRatio", "none");
    svg.style.cssText = "position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none;display:block";
    let element;
    if (type === "circle") {
        element = document.createElementNS(SVG_NS, "ellipse");
        element.setAttribute("cx", String(w / 2)); element.setAttribute("cy", String(h / 2));
        element.setAttribute("rx", String(w / 2)); element.setAttribute("ry", String(h / 2));
    } else {
        element = document.createElementNS(SVG_NS, "rect");
        element.setAttribute("x", "0"); element.setAttribute("y", "0");
        element.setAttribute("width", String(w)); element.setAttribute("height", String(h));
        const radius = type === "square" ? 5 : 3;
        element.setAttribute("rx", String(radius)); element.setAttribute("ry", String(radius));
    }
    element.setAttribute("fill", "none");
    applyStrokeAttrs(element, spec);
    svg.appendChild(element);
    shape.appendChild(svg);
}

// ----- painel -----
const strokeBlock = document.getElementById("strokeBlock");
const outlineBasicRow = document.getElementById("outlineBasicRow");
const strokeAdvanced = document.getElementById("strokeAdvanced");
const outlineColorInput = document.getElementById("outlineColor");
const outlineWidthInput = document.getElementById("outlineWidth");
const strokeCapSelect = document.getElementById("strokeCapSelect");
const strokeJoinSelect = document.getElementById("strokeJoinSelect");
const strokeMiterInput = document.getElementById("strokeMiterInput");
const strokeDashSelect = document.getElementById("strokeDashSelect");
const strokeDashCustom = document.getElementById("strokeDashCustom");

let strokeCustomPending = null; // traço "Personalizado" escolhido, mas ainda sem números válidos
function syncStrokePanel() {
    if (!selectedShape || extraSelection.size) return;
    const shape = selectedShape;
    const supported = STROKE_TYPES.indexOf(shape.dataset.type) !== -1;
    strokeBlock.hidden = !supported;
    if (!supported) return;
    const isPath = shape.dataset.type === "path";
    const prefix = strokePrefix(shape);
    outlineBasicRow.hidden = isPath;
    const width = parseFloat(shape.dataset[prefix + "Width"]) || 0;
    strokeAdvanced.hidden = width <= 0;
    if (!isPath) {
        outlineWidthInput.value = String(width);
        outlineColorInput.value = HEX_COLOR.test(shape.dataset.outlineColor || "") ? shape.dataset.outlineColor : "#000000";
    }
    const spec = strokeSpec(shape);
    const data = shape.dataset;
    strokeCapSelect.value = spec ? spec.cap : (data[prefix + "Cap"] || (isPath ? "round" : "butt"));
    strokeJoinSelect.value = spec ? spec.join : (data[prefix + "Join"] || (isPath ? "round" : "miter"));
    strokeMiterInput.value = spec ? String(spec.miter) : "4";
    strokeMiterInput.disabled = strokeJoinSelect.value !== "miter";
    const dash = data[prefix + "Dash"] || "";
    const pending = strokeCustomPending === shape;
    strokeDashSelect.value = dash === "dash" || dash === "dot" ? dash : (dash || pending ? "custom" : "");
    strokeDashCustom.hidden = strokeDashSelect.value !== "custom";
    if (strokeDashSelect.value === "custom" && dash) strokeDashCustom.value = dash;
}

function commitStrokeFromPanel() {
    if (!selectedShape || extraSelection.size) return;
    const shape = selectedShape;
    if (STROKE_TYPES.indexOf(shape.dataset.type) === -1) return;
    const isPath = shape.dataset.type === "path";
    const prefix = strokePrefix(shape);
    if (!isPath) {
        const width = Math.max(0, Math.min(200, Number(outlineWidthInput.value) || 0));
        if (width > 0) {
            shape.dataset.outlineWidth = String(width);
            shape.dataset.outlineColor = outlineColorInput.value;
        } else {
            delete shape.dataset.outlineWidth;
        }
    }
    shape.dataset[prefix + "Cap"] = strokeCapSelect.value;
    shape.dataset[prefix + "Join"] = strokeJoinSelect.value;
    shape.dataset[prefix + "Miter"] = String(Math.max(1, Math.min(20, Number(strokeMiterInput.value) || 4)));
    let dash = strokeDashSelect.value;
    strokeCustomPending = null;
    if (dash === "custom") {
        const parsed = parseDashText(strokeDashCustom.value);
        dash = parsed || "";
        if (!parsed) strokeCustomPending = shape;
    }
    if (dash) shape.dataset[prefix + "Dash"] = dash; else delete shape.dataset[prefix + "Dash"];
    applyEffects(shape);
    syncStrokePanel();
    updateSelectionBox();
    scheduleHistory();
}
[outlineColorInput, outlineWidthInput, strokeCapSelect, strokeJoinSelect, strokeMiterInput, strokeDashSelect].forEach(function(input) {
    input.addEventListener("input", commitStrokeFromPanel);
    input.addEventListener("change", commitStrokeFromPanel);
});
strokeDashCustom.addEventListener("change", commitStrokeFromPanel);
strokeDashCustom.addEventListener("input", function() { if (parseDashText(strokeDashCustom.value)) commitStrokeFromPanel(); });

const baseSyncEffectsPanel = syncEffectsPanel;
syncEffectsPanel = function() { baseSyncEffectsPanel(); syncStrokePanel(); };

// ==========================================
// DEGRADÊ COM VÁRIAS PARADAS (Etapa 14)
// ==========================================
function stopColorCSS(stop) {
    if (stop.a >= 1) return stop.c;
    const rgb = hexToRgb(stop.c);
    return "rgba(" + rgb[0] + ", " + rgb[1] + ", " + rgb[2] + ", " + Math.round(stop.a * 1000) / 1000 + ")";
}

function stopsToGradientJSON(g, stops) {
    const sorted = stops.slice().sort(function(a, b) { return a.o - b.o; });
    const result = { type: g.type, c1: sorted[0].c, c2: sorted[sorted.length - 1].c, angle: g.angle };
    const trivial = sorted.length === 2 && sorted[0].o === 0 && sorted[1].o === 1 && sorted[0].a >= 1 && sorted[1].a >= 1;
    if (!trivial) result.stops = sorted.map(function(s) { return { o: Math.round(s.o * 1000) / 1000, c: s.c, a: Math.round(s.a * 1000) / 1000 }; });
    return JSON.stringify(result);
}

function gradientWithEnd(g, secondary, color) {
    const stops = g.stops.map(function(s) { return { o: s.o, c: s.c, a: s.a }; });
    stops[secondary ? stops.length - 1 : 0].c = color;
    return stopsToGradientJSON(g, stops);
}

function interpolateStops(stops, t) {
    if (t <= stops[0].o) return { c: stops[0].c, a: stops[0].a };
    const last = stops[stops.length - 1];
    if (t >= last.o) return { c: last.c, a: last.a };
    for (let k = 0; k < stops.length - 1; k++) {
        const a = stops[k], b = stops[k + 1];
        if (t >= a.o && t <= b.o) {
            const f = b.o === a.o ? 0 : (t - a.o) / (b.o - a.o);
            return { c: mixHex(a.c, b.c, f), a: a.a + (b.a - a.a) * f };
        }
    }
    return { c: last.c, a: last.a };
}

// ----- editor de degradê na prancheta -----
let gradientEditActive = false;
let gradientOverlay = null;
let gradientSelectedStop = null;
let gradientDrag = null;
const gradientEditButton = document.getElementById("gradientEditCanvas");

function gradientFrame(shape) {
    return {
        cx: parseFloat(shape.style.left) || 0, cy: parseFloat(shape.style.top) || 0,
        w: shape.offsetWidth, h: shape.offsetHeight,
        theta: (Number(shape.dataset.rotation) || 0) * Math.PI / 180,
        sx: shape.dataset.flipX === "true" ? -1 : 1, sy: shape.dataset.flipY === "true" ? -1 : 1
    };
}
function frameToCanvas(f, lx, ly) {
    const x = lx * f.sx, y = ly * f.sy;
    return [f.cx + x * Math.cos(f.theta) - y * Math.sin(f.theta), f.cy + x * Math.sin(f.theta) + y * Math.cos(f.theta)];
}
function canvasToFrame(f, px, py) {
    const dx = px - f.cx, dy = py - f.cy;
    const rx = dx * Math.cos(f.theta) + dy * Math.sin(f.theta), ry = -dx * Math.sin(f.theta) + dy * Math.cos(f.theta);
    return [rx * f.sx, ry * f.sy];
}
// eixo do degradê em coordenadas locais (origem no centro da caixa): direção unitária e comprimento total
function gradientAxis(g, f) {
    if (g.type === "radial") return { u: [1, 0], length: f.w / 2 * Math.SQRT2, origin: 0 };
    const a = g.angle * Math.PI / 180;
    const u = [Math.sin(a), -Math.cos(a)];
    const half = (Math.abs(f.w * u[0]) + Math.abs(f.h * u[1])) / 2;
    return { u: u, length: 2 * half, origin: -half };
}
function axisPoint(axis, t) {
    const d = axis.origin + axis.length * t;
    return [axis.u[0] * d, axis.u[1] * d];
}

function ensureGradientOverlay() {
    if (gradientOverlay && gradientOverlay.isConnected) return gradientOverlay;
    gradientOverlay = document.createElementNS(SVG_NS, "svg");
    gradientOverlay.setAttribute("class", "gradient-overlay");
    gradientOverlay.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;pointer-events:none;z-index:100001";
    canvas.appendChild(gradientOverlay);
    return gradientOverlay;
}

function setGradientEditing(active) {
    gradientEditActive = active;
    if (gradientEditButton) {
        gradientEditButton.setAttribute("aria-pressed", active ? "true" : "false");
        gradientEditButton.classList.toggle("active", active);
    }
    if (active && vectorEdit) exitVectorEdit();
    gradientSelectedStop = null;
    renderGradientOverlay();
}

function renderGradientOverlay() {
    const overlay = ensureGradientOverlay();
    overlay.innerHTML = "";
    if (!gradientEditActive) return;
    const shape = selectedShape;
    const g = shape && !extraSelection.size ? parseGradient(shape) : null;
    if (!g || shape.dataset.hidden === "true") {
        if (gradientEditActive && !g) { gradientEditActive = false; if (gradientEditButton) { gradientEditButton.setAttribute("aria-pressed", "false"); gradientEditButton.classList.remove("active"); } }
        return;
    }
    const f = gradientFrame(shape);
    const axis = gradientAxis(g, f);
    const unit = 1 / overlayZoom();
    const p0 = frameToCanvas(f, ...axisPoint(axis, 0)), p1 = frameToCanvas(f, ...axisPoint(axis, 1));
    const track = svgElement("line", { x1: p0[0], y1: p0[1], x2: p1[0], y2: p1[1], stroke: "#ffffff", "stroke-width": 5 * unit, "stroke-linecap": "round", opacity: ".9", style: "pointer-events:stroke;cursor:copy" });
    track.setAttribute("data-gradient-track", "1");
    overlay.appendChild(track);
    overlay.appendChild(svgElement("line", { x1: p0[0], y1: p0[1], x2: p1[0], y2: p1[1], stroke: "#0b0d14", "stroke-width": 2 * unit, "stroke-linecap": "round", style: "pointer-events:none" }));
    g.stops.forEach(function(stop, index) {
        const p = frameToCanvas(f, ...axisPoint(axis, stop.o));
        const end = index === 0 || index === g.stops.length - 1;
        const selected = gradientSelectedStop === index;
        const handle = svgElement("circle", {
            cx: p[0], cy: p[1], r: (selected ? 9 : 7) * unit, fill: stop.c, stroke: selected ? "#E9A33B" : "#ffffff", "stroke-width": (selected ? 3 : 2.5) * unit,
            style: "pointer-events:all;cursor:" + (end && g.type === "radial" ? "default" : "grab")
        });
        handle.setAttribute("data-gradient-stop", String(index));
        const title = document.createElementNS(SVG_NS, "title");
        title.textContent = Math.round(stop.o * 100) + "% · " + stop.c + (end ? "" : " — Delete remove");
        handle.appendChild(title);
        overlay.appendChild(handle);
    });
}

function writeGradientStops(shape, g, stops) {
    shape.dataset.gradient = stopsToGradientJSON(g, stops);
    applyEffects(shape);
}

function gradientPointerT(event, shape, g) {
    const f = gradientFrame(shape);
    const axis = gradientAxis(g, f);
    const local = canvasToFrame(f, ...canvasPointOf(event));
    const along = local[0] * axis.u[0] + local[1] * axis.u[1];
    return { t: (along - axis.origin) / axis.length, local: local, f: f };
}

document.addEventListener("pointerdown", function(event) {
    if (!gradientEditActive || event.button !== 0) return;
    const target = event.target;
    if (!target || !target.closest || !target.closest("svg.gradient-overlay")) return;
    const shape = selectedShape;
    const g = shape && parseGradient(shape);
    if (!g) return;
    event.preventDefault();
    event.stopPropagation();
    const stopAttr = target.getAttribute && target.getAttribute("data-gradient-stop");
    if (stopAttr === null || stopAttr === undefined) return; // trilho: duplo clique adiciona parada
    const index = Number(stopAttr);
    gradientSelectedStop = index;
    gradientDrag = { shape: shape, index: index, moved: false, before: shape.dataset.gradient };
    try { target.setPointerCapture(event.pointerId); } catch (error) { /* ignorar */ }
    renderGradientOverlay();
}, true);

document.addEventListener("pointermove", function(event) {
    if (!gradientDrag) return;
    const shape = gradientDrag.shape;
    const g = parseGradient(shape);
    if (!g) return;
    const info = gradientPointerT(event, shape, g);
    const last = g.stops.length - 1;
    const index = gradientDrag.index;
    const stops = g.stops.map(function(s) { return { o: s.o, c: s.c, a: s.a }; });
    if (index === 0 || index === last) {
        if (g.type === "radial") return;
        // arrastar uma ponta gira o degradê; a outra ponta acompanha
        const vx = info.local[0], vy = info.local[1];
        let angle = Math.atan2(vx, -vy) * 180 / Math.PI;
        if (index === 0) angle += 180;
        angle = ((Math.round(angle) % 360) + 360) % 360;
        if (event.shiftKey) angle = Math.round(angle / 15) * 15 % 360;
        g.angle = angle;
        gradientDrag.moved = true;
        shape.dataset.gradient = stopsToGradientJSON(g, stops);
        applyEffects(shape);
    } else {
        const lo = stops[index - 1].o + 0.005, hi = stops[index + 1].o - 0.005;
        stops[index].o = Math.max(lo, Math.min(hi, info.t));
        gradientDrag.moved = true;
        writeGradientStops(shape, g, stops);
    }
    renderGradientOverlay();
    syncEffectsPanel();
}, true);

function endGradientDrag() {
    if (!gradientDrag) return;
    const moved = gradientDrag.moved;
    gradientDrag = null;
    if (moved) recordHistory();
}
document.addEventListener("pointerup", endGradientDrag, true);
document.addEventListener("pointercancel", endGradientDrag, true);

document.addEventListener("dblclick", function(event) {
    if (!gradientEditActive || !event.target || !event.target.getAttribute) return;
    if (event.target.getAttribute("data-gradient-track") === null) return;
    const shape = selectedShape;
    const g = shape && parseGradient(shape);
    if (!g || g.stops.length >= 12) return;
    event.preventDefault();
    event.stopPropagation();
    const info = gradientPointerT(event, shape, g);
    const t = Math.max(0.02, Math.min(0.98, info.t));
    const fill = interpolateStops(g.stops, t);
    const stops = g.stops.map(function(s) { return { o: s.o, c: s.c, a: s.a }; });
    stops.push({ o: t, c: fill.c, a: fill.a });
    stops.sort(function(a, b) { return a.o - b.o; });
    gradientSelectedStop = stops.findIndex(function(s) { return s.o === t; });
    writeGradientStops(shape, g, stops);
    recordHistory();
    renderGradientOverlay();
    syncEffectsPanel();
}, true);

window.addEventListener("keydown", function(event) {
    if (!gradientEditActive || gradientSelectedStop === null) return;
    if (event.key !== "Delete" && event.key !== "Backspace") return;
    if (isTextEditing(event.target) || document.querySelector(".studio-dialog")) return;
    const shape = selectedShape;
    const g = shape && parseGradient(shape);
    if (!g || gradientSelectedStop === 0 || gradientSelectedStop >= g.stops.length - 1) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const stops = g.stops.filter(function(s, k) { return k !== gradientSelectedStop; }).map(function(s) { return { o: s.o, c: s.c, a: s.a }; });
    gradientSelectedStop = null;
    writeGradientStops(shape, g, stops);
    recordHistory();
    renderGradientOverlay();
    syncEffectsPanel();
}, true);

if (gradientEditButton) gradientEditButton.addEventListener("click", function() { setGradientEditing(!gradientEditActive); });

const baseUpdateSelectionBox = updateSelectionBox;
updateSelectionBox = function() { baseUpdateSelectionBox.apply(this, arguments); if (gradientEditActive) renderGradientOverlay(); };

// ----- linhas de paradas no painel -----
const gradientAlpha1 = document.getElementById("gradientAlpha1");
const gradientAlpha2 = document.getElementById("gradientAlpha2");
const gradientMidStops = document.getElementById("gradientMidStops");
const gradientAddStop = document.getElementById("gradientAddStop");

function renderGradientStopRows(g) {
    const active = document.activeElement;
    if (active !== gradientAlpha1) gradientAlpha1.value = String(Math.round(g.stops[0].a * 100));
    if (active !== gradientAlpha2) gradientAlpha2.value = String(Math.round(g.stops[g.stops.length - 1].a * 100));
    if (gradientMidStops.contains(active)) return; // não recria a linha que está sendo editada
    gradientMidStops.innerHTML = "";
    g.stops.forEach(function(stop, index) {
        if (index === 0 || index === g.stops.length - 1) return;
        const row = document.createElement("div");
        row.className = "stop-row";
        row.dataset.index = String(index);
        row.innerHTML = '<input type="color" class="stop-color" aria-label="Cor da parada">' +
            '<input type="number" class="stop-pos" min="1" max="99" step="1" aria-label="Posição (%)" title="Posição (%)">' +
            '<input type="number" class="stop-alpha" min="0" max="100" step="1" aria-label="Opacidade (%)" title="Opacidade (%)">' +
            '<button type="button" class="stop-remove" aria-label="Remover parada" title="Remover parada">✕</button>';
        row.querySelector(".stop-color").value = stop.c;
        row.querySelector(".stop-pos").value = String(Math.round(stop.o * 100));
        row.querySelector(".stop-alpha").value = String(Math.round(stop.a * 100));
        gradientMidStops.appendChild(row);
    });
}

function stopsFromPanel(g) {
    const stops = [{ o: 0, c: gradientColor1.value, a: Math.max(0, Math.min(1, (Number(gradientAlpha1.value) || 0) / 100)) }];
    gradientMidStops.querySelectorAll(".stop-row").forEach(function(row) {
        const o = Math.max(0.01, Math.min(0.99, (Number(row.querySelector(".stop-pos").value) || 0) / 100));
        stops.push({ o: o, c: row.querySelector(".stop-color").value, a: Math.max(0, Math.min(1, (Number(row.querySelector(".stop-alpha").value) || 0) / 100)) });
    });
    stops.push({ o: 1, c: gradientColor2.value, a: Math.max(0, Math.min(1, (Number(gradientAlpha2.value) || 0) / 100)) });
    return stops;
}

function commitGradientStopsFromPanel() {
    if (!selectedShape || extraSelection.size) return;
    const g = parseGradient(selectedShape);
    if (!g) return;
    g.type = gradientType.value;
    g.angle = Number(gradientAngle.value) || 0;
    selectedShape.dataset.gradient = stopsToGradientJSON(g, stopsFromPanel(g));
    applyEffects(selectedShape);
    renderGradientOverlay();
    scheduleHistory();
}

gradientMidStops.addEventListener("input", function(event) {
    if (event.target.closest(".stop-row")) commitGradientStopsFromPanel();
});
gradientMidStops.addEventListener("click", function(event) {
    const remove = event.target.closest && event.target.closest(".stop-remove");
    if (!remove) return;
    remove.closest(".stop-row").remove();
    commitGradientStopsFromPanel();
    syncEffectsPanel();
});
[gradientAlpha1, gradientAlpha2].forEach(function(input) { input.addEventListener("input", commitGradientStopsFromPanel); });
gradientAddStop.addEventListener("click", function() {
    if (!selectedShape || extraSelection.size) return;
    const g = parseGradient(selectedShape);
    if (!g || g.stops.length >= 12) { showNotification("Limite de 12 paradas."); return; }
    // nova parada no meio do maior intervalo
    let at = 0, gap = -1;
    for (let k = 0; k < g.stops.length - 1; k++) { const d = g.stops[k + 1].o - g.stops[k].o; if (d > gap) { gap = d; at = k; } }
    const t = (g.stops[at].o + g.stops[at + 1].o) / 2;
    const fill = interpolateStops(g.stops, t);
    const stops = g.stops.map(function(s) { return { o: s.o, c: s.c, a: s.a }; });
    stops.push({ o: t, c: fill.c, a: fill.a });
    stops.sort(function(a, b) { return a.o - b.o; });
    writeGradientStops(selectedShape, g, stops);
    syncEffectsPanel();
    renderGradientOverlay();
    scheduleHistory();
});

const gradientSyncBefore = syncEffectsPanel;
syncEffectsPanel = function() {
    gradientSyncBefore();
    if (!selectedShape || extraSelection.size) return;
    const g = parseGradient(selectedShape);
    if (g) renderGradientStopRows(g);
    if (gradientEditActive) renderGradientOverlay();
};

// ==========================================
// CORES GLOBAIS DO PROJETO E PALETAS PERSONALIZADAS (Etapa 14)
// ==========================================
// Cor global: um nome + uma cor guardados no projeto. Elementos "vinculados" (colorRef = preenchimento,
// strokeRef = contorno) mudam juntos quando a cor global é editada. Se o elemento tiver a cor alterada à mão,
// o vínculo é desfeito na próxima edição da global (a cor manual vence).

function newGlobalColorId() { return "gc" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function findGlobalColor(id) { return globalColors.find(function(c) { return c.id === id; }) || null; }
function sanitizeGlobalColors(list) {
    if (!Array.isArray(list)) return [];
    return list.filter(function(c) { return c && typeof c.id === "string" && HEX_COLOR.test(c.color || ""); })
        .slice(0, 48).map(function(c) { return { id: String(c.id).slice(0, 40), name: String(c.name || "Cor").slice(0, 40), color: c.color.toLowerCase() }; });
}

function setShapeFillColor(shape, color) {
    if (shape.dataset.type === "image") return;
    if (shape.dataset.type === "text") { shape.dataset.color = color; shape.style.color = color; return; }
    const previous = selectedShape;
    selectedShape = shape;
    try {
        if (shape.dataset.gradient && supportsGradient(shape)) { selectedShape = previous; return; }
        applyColor(color);
    } finally { selectedShape = previous; }
}

function setShapeStrokeColor(shape, color) {
    if (shape.dataset.type === "path") { shape.dataset.strokeColor = color; applyEffects(shape); return true; }
    if (["rectangle", "square", "circle", "hexagon"].indexOf(shape.dataset.type) !== -1 && shape.dataset.outlineWidth) { shape.dataset.outlineColor = color; applyEffects(shape); return true; }
    return false;
}

function refreshAfterColorChange() {
    updateCommonPanel();
    updatePathPanel();
    syncEffectsPanel();
    renderLayers();
}

function applyGlobalColorToSelection(id, asStroke) {
    const entry = findGlobalColor(id);
    const targets = getSelectedShapes();
    if (!entry) return;
    if (!targets.length) { showNotification("Selecione um elemento para aplicar a cor global \"" + entry.name + "\"."); return; }
    let changed = 0;
    targets.forEach(function(shape) {
        if (asStroke) {
            if (setShapeStrokeColor(shape, entry.color)) { shape.dataset.strokeRef = id; changed++; }
        } else if (shape.dataset.type !== "image" && !(shape.dataset.gradient && supportsGradient(shape))) {
            setShapeFillColor(shape, entry.color);
            shape.dataset.colorRef = id;
            changed++;
        }
    });
    if (!changed) { showNotification(asStroke ? "Nenhum elemento selecionado tem contorno." : "Imagens e elementos com degradê não usam cor sólida (use as pontas do degradê)."); return; }
    refreshAfterColorChange();
    recordHistory();
    showNotification("Cor global \"" + entry.name + "\" vinculada a " + changed + (changed === 1 ? " elemento." : " elementos."));
}

function updateGlobalColor(id, color) {
    const entry = findGlobalColor(id);
    if (!entry) return 0;
    const old = entry.color;
    entry.color = color.toLowerCase();
    let updated = 0;
    getOrderedShapes().forEach(function(shape) {
        if (shape.dataset.colorRef === id) {
            if ((shape.dataset.color || "").toLowerCase() === old) { setShapeFillColor(shape, entry.color); updated++; }
            else delete shape.dataset.colorRef;
        }
        if (shape.dataset.strokeRef === id) {
            const current = (shape.dataset.type === "path" ? shape.dataset.strokeColor : shape.dataset.outlineColor) || "";
            if (current.toLowerCase() === old) { setShapeStrokeColor(shape, entry.color); updated++; }
            else delete shape.dataset.strokeRef;
        }
    });
    refreshAfterColorChange();
    return updated;
}

function removeGlobalColor(id) {
    globalColors = globalColors.filter(function(c) { return c.id !== id; });
    getOrderedShapes().forEach(function(shape) {
        if (shape.dataset.colorRef === id) delete shape.dataset.colorRef;
        if (shape.dataset.strokeRef === id) delete shape.dataset.strokeRef;
    });
}

function linkedCount(id) {
    return getOrderedShapes().filter(function(s) { return s.dataset.colorRef === id || s.dataset.strokeRef === id; }).length;
}

async function addGlobalColorFromSelection() {
    if (globalColors.length >= 48) { showNotification("Limite de 48 cores globais."); return; }
    const base = selectedShape && HEX_COLOR.test(selectedShape.dataset.color || "") ? selectedShape.dataset.color : (recentColors[0] || "#6633ff");
    const name = await studioPrompt({
        title: "Nova cor global",
        message: "A cor " + base + " será guardada no projeto. Dê um nome (ex.: Cor da marca).",
        input: { label: "Nome", value: "Cor " + (globalColors.length + 1), maxLength: 40, requiredMessage: "Informe um nome." },
        confirmText: "Criar"
    });
    if (name === null) return;
    globalColors.push({ id: newGlobalColorId(), name: name.trim() || "Cor", color: base.toLowerCase() });
    recordHistory();
    renderLibraryPanel();
}

// ----- paletas personalizadas (somente neste navegador) -----
const CUSTOM_PALETTE_KEY = "studioDesignPalettes";
function loadCustomPalettes() {
    try {
        const list = JSON.parse(localStorage.getItem(CUSTOM_PALETTE_KEY) || "[]");
        if (!Array.isArray(list)) return [];
        return list.filter(function(p) { return p && typeof p.id === "string" && Array.isArray(p.colors); }).slice(0, 30).map(function(p) {
            return { id: p.id, name: String(p.name || "Paleta").slice(0, 40), colors: p.colors.filter(function(c) { return HEX_COLOR.test(c); }).slice(0, 24) };
        });
    } catch (error) { return []; }
}
function saveCustomPalettes(list) {
    try { localStorage.setItem(CUSTOM_PALETTE_KEY, JSON.stringify(list)); return true; }
    catch (error) { showNotification("Não foi possível salvar as paletas neste navegador."); return false; }
}

function projectColors() {
    const seen = [];
    getOrderedShapes().forEach(function(shape) {
        [shape.dataset.color, shape.dataset.strokeColor, shape.dataset.outlineColor].forEach(function(c) {
            if (c && HEX_COLOR.test(c) && seen.indexOf(c.toLowerCase()) === -1) seen.push(c.toLowerCase());
        });
    });
    return seen.slice(0, 12);
}

function swatchButton(color, title, onClick) {
    const swatch = document.createElement("button");
    swatch.type = "button";
    swatch.className = "library-swatch";
    swatch.style.background = color;
    swatch.dataset.color = color;
    swatch.title = title;
    swatch.addEventListener("click", onClick);
    return swatch;
}

function renderColorsPanel(content) {
    const wrap = document.createElement("div");
    wrap.className = "colors-panel";

    // cores recentes
    if (recentColors.length) {
        const title = document.createElement("h4"); title.textContent = "Cores recentes (conta-gotas)";
        const row = document.createElement("div"); row.className = "swatch-row"; row.dataset.section = "recent";
        recentColors.forEach(function(color) { row.appendChild(swatchButton(color, color + " — clique para aplicar", function(event) { applyPaletteColor(color, event.shiftKey); })); });
        wrap.appendChild(title); wrap.appendChild(row);
    }

    // cores globais
    const gTitle = document.createElement("h4"); gTitle.textContent = "Cores globais do projeto";
    const gHint = document.createElement("p"); gHint.className = "image-hint";
    gHint.textContent = "Aplique uma cor global a elementos; ao editar a cor aqui, todos os vinculados mudam juntos.";
    const gList = document.createElement("div"); gList.className = "global-colors"; gList.dataset.section = "global";
    globalColors.forEach(function(entry) {
        const row = document.createElement("div"); row.className = "global-color"; row.dataset.id = entry.id;
        const picker = document.createElement("input"); picker.type = "color"; picker.value = entry.color; picker.title = "Editar a cor global (muda todos os vinculados)";
        picker.className = "global-color-picker";
        picker.addEventListener("input", function() { updateGlobalColor(entry.id, picker.value); });
        picker.addEventListener("change", function() { recordHistory(); renderLibraryPanel(); });
        const name = document.createElement("span"); name.className = "global-color-name"; name.textContent = entry.name;
        const count = document.createElement("small"); count.textContent = linkedCount(entry.id) + " vinc.";
        const fill = document.createElement("button"); fill.type = "button"; fill.className = "global-apply"; fill.textContent = "Preench."; fill.title = "Aplicar como preenchimento do selecionado (vinculado)";
        fill.addEventListener("click", function() { applyGlobalColorToSelection(entry.id, false); renderLibraryPanel(); });
        const stroke = document.createElement("button"); stroke.type = "button"; stroke.className = "global-apply-stroke"; stroke.textContent = "Contorno"; stroke.title = "Aplicar como contorno do selecionado (vinculado)";
        stroke.addEventListener("click", function() { applyGlobalColorToSelection(entry.id, true); renderLibraryPanel(); });
        const rename = document.createElement("button"); rename.type = "button"; rename.textContent = "✎"; rename.title = "Renomear";
        rename.addEventListener("click", async function() {
            const value = await studioPrompt({ title: "Renomear cor global", input: { label: "Nome", value: entry.name, maxLength: 40, requiredMessage: "Informe um nome." }, confirmText: "Renomear" });
            if (value === null) return;
            entry.name = value.trim() || entry.name; recordHistory(); renderLibraryPanel();
        });
        const del = document.createElement("button"); del.type = "button"; del.className = "global-delete"; del.textContent = "✕"; del.title = "Excluir (os elementos mantêm a cor atual)";
        del.addEventListener("click", async function() {
            const linked = linkedCount(entry.id);
            if (linked) {
                const yes = await studioConfirm({ title: "Excluir cor global", message: "\"" + entry.name + "\" está vinculada a " + linked + " elemento(s). Eles mantêm a cor atual, mas deixam de acompanhar a global.", confirmText: "Excluir" });
                if (!yes) return;
            }
            removeGlobalColor(entry.id); recordHistory(); renderLibraryPanel();
        });
        [picker, name, count, fill, stroke, rename, del].forEach(function(el) { row.appendChild(el); });
        gList.appendChild(row);
    });
    if (!globalColors.length) { const empty = document.createElement("p"); empty.className = "image-hint"; empty.textContent = "Nenhuma cor global ainda."; gList.appendChild(empty); }
    const add = document.createElement("button"); add.type = "button"; add.className = "library-insert wide"; add.id = "addGlobalColor"; add.textContent = "＋ Nova cor global (a partir do selecionado)";
    add.addEventListener("click", addGlobalColorFromSelection);
    [gTitle, gHint, gList, add].forEach(function(el) { wrap.appendChild(el); });

    // paletas personalizadas
    const pTitle = document.createElement("h4"); pTitle.textContent = "Minhas paletas";
    const pHint = document.createElement("p"); pHint.className = "image-hint"; pHint.textContent = "Ficam salvas neste navegador. Alt+clique em uma cor da paleta a remove.";
    const pList = document.createElement("div"); pList.className = "library-palettes"; pList.dataset.section = "custom";
    const palettes = loadCustomPalettes();
    palettes.forEach(function(palette) {
        const row = document.createElement("div"); row.className = "library-palette custom"; row.dataset.palette = palette.name; row.dataset.id = palette.id;
        const name = document.createElement("span"); name.textContent = palette.name;
        const swatches = document.createElement("div");
        palette.colors.forEach(function(color, index) {
            swatches.appendChild(swatchButton(color, color + " — clique aplica; Shift: 2ª cor do degradê; Alt: remove", function(event) {
                if (event.altKey) {
                    palette.colors.splice(index, 1);
                    saveCustomPalettes(palettes); renderLibraryPanel();
                } else applyPaletteColor(color, event.shiftKey);
            }));
        });
        const addColor = document.createElement("button"); addColor.type = "button"; addColor.className = "library-insert add-color"; addColor.textContent = "＋cor";
        addColor.title = "Adicionar a cor do elemento selecionado (ou a última cor do conta-gotas)";
        addColor.addEventListener("click", function() {
            const color = (selectedShape && HEX_COLOR.test(selectedShape.dataset.color || "") ? selectedShape.dataset.color : recentColors[0] || "#6633ff").toLowerCase();
            if (palette.colors.length >= 24) { showNotification("Limite de 24 cores por paleta."); return; }
            if (palette.colors.indexOf(color) === -1) palette.colors.push(color);
            saveCustomPalettes(palettes); renderLibraryPanel();
        });
        const insert = document.createElement("button"); insert.type = "button"; insert.className = "library-insert"; insert.textContent = "▦"; insert.title = "Inserir as cores na prancheta";
        insert.addEventListener("click", function() { if (palette.colors.length) insertPaletteSwatches(palette); });
        const del = document.createElement("button"); del.type = "button"; del.className = "library-insert delete-palette"; del.textContent = "✕"; del.title = "Excluir paleta";
        del.addEventListener("click", async function() {
            const yes = await studioConfirm({ title: "Excluir paleta", message: "Excluir a paleta \"" + palette.name + "\"?", confirmText: "Excluir" });
            if (!yes) return;
            saveCustomPalettes(palettes.filter(function(p) { return p.id !== palette.id; })); renderLibraryPanel();
        });
        [name, swatches, addColor, insert, del].forEach(function(el) { row.appendChild(el); });
        pList.appendChild(row);
    });
    if (!palettes.length) { const empty = document.createElement("p"); empty.className = "image-hint"; empty.textContent = "Nenhuma paleta sua ainda."; pList.appendChild(empty); }
    const newPalette = document.createElement("button"); newPalette.type = "button"; newPalette.className = "library-insert wide"; newPalette.id = "newCustomPalette"; newPalette.textContent = "＋ Nova paleta";
    newPalette.addEventListener("click", async function() {
        if (palettes.length >= 30) { showNotification("Limite de 30 paletas."); return; }
        const name = await studioPrompt({ title: "Nova paleta", input: { label: "Nome", value: "Paleta " + (palettes.length + 1), maxLength: 40, requiredMessage: "Informe um nome." }, confirmText: "Criar" });
        if (name === null) return;
        palettes.push({ id: "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: name.trim() || "Paleta", colors: [] });
        saveCustomPalettes(palettes); renderLibraryPanel();
    });
    const fromProject = document.createElement("button"); fromProject.type = "button"; fromProject.className = "library-insert wide"; fromProject.id = "paletteFromProject"; fromProject.textContent = "＋ Paleta com as cores deste projeto";
    fromProject.addEventListener("click", function() {
        const colors = projectColors();
        if (!colors.length) { showNotification("O projeto ainda não tem cores."); return; }
        if (palettes.length >= 30) { showNotification("Limite de 30 paletas."); return; }
        palettes.push({ id: "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: "Cores de " + (logoName.value || "projeto").slice(0, 24), colors: colors });
        saveCustomPalettes(palettes); renderLibraryPanel();
    });
    [pTitle, pHint, pList, newPalette, fromProject].forEach(function(el) { wrap.appendChild(el); });
    content.appendChild(wrap);
}


// ==========================================
// IMAGENS: AJUSTES NÃO DESTRUTIVOS E RECORTE NA PRANCHETA (Etapa 15)
// ==========================================
// A foto original nunca é alterada: ajustes ficam em dataset.imgAdjust e o recorte em dataset.crop
// (frações 0..1 da foto original). Editor = filtro CSS; exportação = filtro SVG equivalente.
const IMAGE_ADJUST_FIELDS = [
    { key: "b", label: "Brilho", min: 0, max: 200, def: 100, unit: "%" },
    { key: "c", label: "Contraste", min: 0, max: 200, def: 100, unit: "%" },
    { key: "s", label: "Saturação", min: 0, max: 300, def: 100, unit: "%" },
    { key: "e", label: "Exposição", min: -200, max: 200, def: 0, unit: " EV/100" },
    { key: "h", label: "Matiz", min: -180, max: 180, def: 0, unit: "°" },
    { key: "g", label: "Preto e branco", min: 0, max: 100, def: 0, unit: "%" },
    { key: "sp", label: "Sépia", min: 0, max: 100, def: 0, unit: "%" },
    { key: "inv", label: "Inverter", min: 0, max: 100, def: 0, unit: "%" },
    { key: "blur", label: "Desfoque", min: 0, max: 20, def: 0, unit: " px" }
];
const IMAGE_PRESETS = {
    none: {},
    bw: { g: 100, c: 110 },
    sepia: { sp: 90 },
    vivid: { s: 150, c: 110 },
    soft: { c: 85, b: 108, s: 90 },
    dramatic: { c: 140, s: 80, b: 90 },
    negative: { inv: 100 }
};

function parseImageAdjust(shape) {
    const out = {};
    let raw = {};
    try { raw = JSON.parse(shape.dataset.imgAdjust || "{}") || {}; } catch (error) { raw = {}; }
    IMAGE_ADJUST_FIELDS.forEach(function(f) {
        let v = Number(raw[f.key]);
        if (!isFinite(v)) v = f.def;
        out[f.key] = Math.max(f.min, Math.min(f.max, v));
    });
    return out;
}
function imageAdjustIsNeutral(adj) { return IMAGE_ADJUST_FIELDS.every(function(f) { return adj[f.key] === f.def; }); }
function writeImageAdjust(shape, adj) {
    if (imageAdjustIsNeutral(adj)) { delete shape.dataset.imgAdjust; return; }
    const compact = {};
    IMAGE_ADJUST_FIELDS.forEach(function(f) { if (adj[f.key] !== f.def) compact[f.key] = adj[f.key]; });
    shape.dataset.imgAdjust = JSON.stringify(compact);
}
function imageGain(adj) { return (adj.b / 100) * Math.pow(2, adj.e / 100); }

function imageFilterCSS(adj) {
    if (imageAdjustIsNeutral(adj)) return "";
    const parts = [];
    const gain = imageGain(adj);
    if (Math.abs(gain - 1) > 1e-6) parts.push("brightness(" + gain.toFixed(4) + ")");
    if (adj.c !== 100) parts.push("contrast(" + (adj.c / 100) + ")");
    if (adj.s !== 100) parts.push("saturate(" + (adj.s / 100) + ")");
    if (adj.h) parts.push("hue-rotate(" + adj.h + "deg)");
    if (adj.g) parts.push("grayscale(" + (adj.g / 100) + ")");
    if (adj.sp) parts.push("sepia(" + (adj.sp / 100) + ")");
    if (adj.inv) parts.push("invert(" + (adj.inv / 100) + ")");
    if (adj.blur) parts.push("blur(" + adj.blur + "px)");
    return parts.join(" ");
}

// Filtro SVG equivalente (mesma ordem do CSS; color-interpolation-filters=sRGB como o CSS).
function imageFilterSVG(adj, id) {
    if (imageAdjustIsNeutral(adj)) return "";
    const f = [];
    const lin = function(slope, intercept) {
        const attrs = ' type="linear" slope="' + slope + '" intercept="' + intercept + '"';
        return "<feComponentTransfer><feFuncR" + attrs + "/><feFuncG" + attrs + "/><feFuncB" + attrs + "/></feComponentTransfer>";
    };
    const matrix = function(values) { return '<feColorMatrix type="matrix" values="' + values.map(function(v) { return +v.toFixed(5); }).join(" ") + '"/>'; };
    const gain = imageGain(adj);
    if (Math.abs(gain - 1) > 1e-6) f.push(lin(+gain.toFixed(5), 0));
    if (adj.c !== 100) { const c = adj.c / 100; f.push(lin(c, +(0.5 - 0.5 * c).toFixed(5))); }
    if (adj.s !== 100) f.push('<feColorMatrix type="saturate" values="' + (adj.s / 100) + '"/>');
    if (adj.h) f.push('<feColorMatrix type="hueRotate" values="' + adj.h + '"/>');
    if (adj.g) {
        const k = 1 - adj.g / 100;
        f.push(matrix([0.2126 + 0.7874 * k, 0.7152 - 0.7152 * k, 0.0722 - 0.0722 * k, 0, 0,
            0.2126 - 0.2126 * k, 0.7152 + 0.2848 * k, 0.0722 - 0.0722 * k, 0, 0,
            0.2126 - 0.2126 * k, 0.7152 - 0.7152 * k, 0.0722 + 0.9278 * k, 0, 0, 0, 0, 0, 1, 0]));
    }
    if (adj.sp) {
        const k = 1 - adj.sp / 100;
        f.push(matrix([0.393 + 0.607 * k, 0.769 - 0.769 * k, 0.189 - 0.189 * k, 0, 0,
            0.349 - 0.349 * k, 0.686 + 0.314 * k, 0.168 - 0.168 * k, 0, 0,
            0.272 - 0.272 * k, 0.534 - 0.534 * k, 0.131 + 0.869 * k, 0, 0, 0, 0, 0, 1, 0]));
    }
    if (adj.inv) { const a = adj.inv / 100; f.push(lin(+(1 - 2 * a).toFixed(5), a)); }
    if (adj.blur) f.push('<feGaussianBlur stdDeviation="' + adj.blur + '"/>');
    const region = adj.blur ? ' x="-20%" y="-20%" width="140%" height="140%"' : "";
    return '<filter id="' + id + '" color-interpolation-filters="sRGB"' + region + ">" + f.join("") + "</filter>";
}

function parseImageCrop(shape) {
    try {
        const c = JSON.parse(shape.dataset.crop || "null");
        if (c && c.w > 0.001 && c.h > 0.001 && c.x >= -1e-6 && c.y >= -1e-6 && c.x + c.w <= 1 + 1e-6 && c.y + c.h <= 1 + 1e-6) return { x: c.x, y: c.y, w: c.w, h: c.h };
    } catch (error) { /* sem recorte */ }
    return null;
}

function applyImageState(shape) {
    const img = shape.querySelector(":scope > img");
    if (!img) return;
    const crop = parseImageCrop(shape);
    const adjustCSS = imageFilterCSS(parseImageAdjust(shape));
    img.style.filter = adjustCSS;
    if (crop) {
        shape.style.overflow = "hidden";
        img.style.position = "absolute";
        img.style.maxWidth = "none";
        img.style.objectFit = "fill";
        img.style.width = (100 / crop.w) + "%";
        img.style.height = (100 / crop.h) + "%";
        img.style.left = (-crop.x / crop.w * 100) + "%";
        img.style.top = (-crop.y / crop.h * 100) + "%";
    } else {
        if (!cropState || cropState.shape !== shape) shape.style.removeProperty("overflow");
        ["position", "maxWidth", "left", "top"].forEach(function(k) { img.style[k] = ""; });
        img.style.width = ""; img.style.height = "";
        img.style.objectFit = shape.dataset.fit === "cover" ? "cover" : "";
    }
}

// Marcação SVG de uma imagem (usada por createSVG): recorte por clipPath + filtro.
function imageExportMarkup(shape, transform, w, h, uid) {
    const src = escapeXML(shape.dataset.src);
    const crop = parseImageCrop(shape);
    const adj = parseImageAdjust(shape);
    const fid = "imgf" + uid;
    const filter = imageFilterSVG(adj, fid);
    const filterAttr = filter ? ' filter="url(#' + fid + ')"' : "";
    if (!crop) {
        const fit = shape.dataset.fit === "cover" ? "xMidYMid slice" : "xMidYMid meet";
        return filter + '<image href="' + src + '" x="' + (-w / 2) + '" y="' + (-h / 2) + '" width="' + w + '" height="' + h + '" preserveAspectRatio="' + fit + '"' + filterAttr + ' transform="' + transform + '"/>';
    }
    const cid = "imgc" + uid;
    const fw = w / crop.w, fh = h / crop.h;
    return filter + '<clipPath id="' + cid + '"><rect x="' + (-w / 2) + '" y="' + (-h / 2) + '" width="' + w + '" height="' + h + '" transform="' + transform + '"/></clipPath>' +
        '<g clip-path="url(#' + cid + ')"><image href="' + src + '" x="' + (-w / 2 - crop.x * fw) + '" y="' + (-h / 2 - crop.y * fh) + '" width="' + fw + '" height="' + fh + '" preserveAspectRatio="none"' + filterAttr + ' transform="' + transform + '"/></g>';
}

// ----- recorte interativo -----
let cropState = null; // { shape, F, R, layer, rect, ghost, apply }
function shapeLocalDelta(shape, dxScreen, dyScreen) {
    const z = overlayZoom();
    const a = -(Number(shape.dataset.rotation) || 0) * Math.PI / 180;
    const dx = dxScreen / z, dy = dyScreen / z;
    const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
    return [lx * (shape.dataset.flipX === "true" ? -1 : 1), ly * (shape.dataset.flipY === "true" ? -1 : 1)];
}

function fullImageRect(shape) {
    const W = parseFloat(shape.style.width) || shape.offsetWidth, H = parseFloat(shape.style.height) || shape.offsetHeight;
    const img = shape.querySelector(":scope > img");
    const crop = parseImageCrop(shape);
    if (crop) return { x: -W / 2 - crop.x / crop.w * W, y: -H / 2 - crop.y / crop.h * H, w: W / crop.w, h: H / crop.h, W: W, H: H };
    const nw = img.naturalWidth || W, nh = img.naturalHeight || H;
    const scale = shape.dataset.fit === "cover" ? Math.max(W / nw, H / nh) : Math.min(W / nw, H / nh);
    return { x: -nw * scale / 2, y: -nh * scale / 2, w: nw * scale, h: nh * scale, W: W, H: H };
}

function startImageCrop(shape) {
    shape = shape || selectedShape;
    if (!shape || shape.dataset.type !== "image" || isLocked(shape)) return;
    const img = shape.querySelector(":scope > img");
    if (!img || !img.complete || !img.naturalWidth) { showNotification("Aguarde a imagem carregar para cortar."); return; }
    if (cropState) cancelImageCrop();
    const F = fullImageRect(shape);
    const R = {
        x: Math.max(F.x, -F.W / 2), y: Math.max(F.y, -F.H / 2),
        r: Math.min(F.x + F.w, F.W / 2), b: Math.min(F.y + F.h, F.H / 2)
    };
    R.w = R.r - R.x; R.h = R.b - R.y;
    shape.style.overflow = "visible";
    img.style.visibility = "hidden";
    const layer = document.createElement("div");
    layer.className = "crop-layer";
    layer.style.cssText = "position:absolute;left:50%;top:50%;width:0;height:0;z-index:100000";
    const ghost = document.createElement("img");
    ghost.src = img.src; ghost.draggable = false;
    ghost.style.cssText = "position:absolute;opacity:.35;pointer-events:none;max-width:none;object-fit:fill;left:" + F.x + "px;top:" + F.y + "px;width:" + F.w + "px;height:" + F.h + "px";
    const rect = document.createElement("div");
    rect.className = "crop-rect";
    rect.style.cssText = "position:absolute;overflow:hidden;outline:2px dashed #E9A33B;cursor:move;box-sizing:border-box";
    const inner = document.createElement("img");
    inner.src = img.src; inner.draggable = false;
    inner.style.cssText = "position:absolute;pointer-events:none;max-width:none;object-fit:fill;width:" + F.w + "px;height:" + F.h + "px";
    inner.style.filter = img.style.filter;
    rect.appendChild(inner);
    layer.appendChild(ghost); layer.appendChild(rect);
    const handles = [["nw", 0, 0], ["n", .5, 0], ["ne", 1, 0], ["e", 1, .5], ["se", 1, 1], ["s", .5, 1], ["sw", 0, 1], ["w", 0, .5]];
    cropState = { shape: shape, F: F, R: R, layer: layer, rect: rect, inner: inner, handleEls: [] };
    handles.forEach(function(hd) {
        const el = document.createElement("div");
        el.className = "crop-handle"; el.dataset.cropHandle = hd[0];
        el.style.cssText = "position:absolute;width:12px;height:12px;margin:-6px 0 0 -6px;background:#fff;border:2px solid #E9A33B;border-radius:3px;box-sizing:border-box;cursor:" + hd[0] + "-resize;touch-action:none";
        el._fx = hd[1]; el._fy = hd[2];
        layer.appendChild(el);
        cropState.handleEls.push(el);
        el.addEventListener("pointerdown", function(e) { beginCropDrag(e, hd[0]); });
    });
    rect.addEventListener("pointerdown", function(e) { beginCropDrag(e, "move"); });
    ["mousedown", "click", "dblclick"].forEach(function(n) { layer.addEventListener(n, function(e) { e.stopPropagation(); }); });
    shape.appendChild(layer);
    layoutCrop();
    syncCropButtons();
    selectionBox.hidden = true;
    showNotification("Corte: arraste as alças ou o retângulo. Enter aplica, Esc cancela.", 4500);
}

function layoutCrop() {
    if (!cropState) return;
    const R = cropState.R, F = cropState.F;
    const s = cropState.rect.style;
    s.left = R.x + "px"; s.top = R.y + "px"; s.width = R.w + "px"; s.height = R.h + "px";
    cropState.inner.style.left = (F.x - R.x) + "px"; cropState.inner.style.top = (F.y - R.y) + "px";
    cropState.handleEls.forEach(function(el) { el.style.left = (R.x + R.w * el._fx) + "px"; el.style.top = (R.y + R.h * el._fy) + "px"; });
}

function beginCropDrag(event, mode) {
    if (!cropState || event.button !== 0) return;
    event.preventDefault(); event.stopPropagation();
    const start = { x: event.clientX, y: event.clientY, R: Object.assign({}, cropState.R) };
    const F = cropState.F, MIN = 10;
    const move = function(e) {
        const d = shapeLocalDelta(cropState.shape, e.clientX - start.x, e.clientY - start.y);
        let L = start.R.x, T = start.R.y, Rr = start.R.x + start.R.w, B = start.R.y + start.R.h;
        if (mode === "move") {
            const dx = Math.max(F.x - L, Math.min(F.x + F.w - Rr, d[0])), dy = Math.max(F.y - T, Math.min(F.y + F.h - B, d[1]));
            L += dx; Rr += dx; T += dy; B += dy;
        } else {
            if (mode.indexOf("w") !== -1) L = Math.max(F.x, Math.min(Rr - MIN, L + d[0]));
            if (mode.indexOf("e") !== -1) Rr = Math.min(F.x + F.w, Math.max(L + MIN, Rr + d[0]));
            if (mode.indexOf("n") !== -1) T = Math.max(F.y, Math.min(B - MIN, T + d[1]));
            if (mode.indexOf("s") !== -1) B = Math.min(F.y + F.h, Math.max(T + MIN, B + d[1]));
        }
        cropState.R = { x: L, y: T, w: Rr - L, h: B - T };
        layoutCrop();
    };
    const up = function() { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
}

function endCropUI() {
    if (!cropState) return;
    const shape = cropState.shape;
    if (cropState.layer.parentNode) cropState.layer.remove();
    const img = shape.querySelector(":scope > img");
    if (img) img.style.visibility = "";
    cropState = null;
    applyImageState(shape);
    syncCropButtons();
    updateSelectionBox();
}
function cancelImageCrop() { if (cropState) endCropUI(); }

function applyImageCrop() {
    if (!cropState) return;
    const shape = cropState.shape, F = cropState.F, R = cropState.R;
    const sx = shape.dataset.flipX === "true" ? -1 : 1, sy = shape.dataset.flipY === "true" ? -1 : 1;
    const a = (Number(shape.dataset.rotation) || 0) * Math.PI / 180;
    const lx = (R.x + R.w / 2) * sx, ly = (R.y + R.h / 2) * sy;
    const left = (parseFloat(shape.style.left) || 0) + lx * Math.cos(a) - ly * Math.sin(a);
    const top = (parseFloat(shape.style.top) || 0) + lx * Math.sin(a) + ly * Math.cos(a);
    const crop = { x: (R.x - F.x) / F.w, y: (R.y - F.y) / F.h, w: R.w / F.w, h: R.h / F.h };
    ["x", "y", "w", "h"].forEach(function(k) { crop[k] = +Math.max(0, Math.min(1, crop[k])).toFixed(6); });
    crop.w = Math.min(crop.w, 1 - crop.x); crop.h = Math.min(crop.h, 1 - crop.y);
    const full = crop.x < 0.0005 && crop.y < 0.0005 && crop.w > 0.9990 && crop.h > 0.9990;
    endCropUI();
    shape.style.width = R.w + "px"; shape.style.height = R.h + "px";
    shape.style.left = left + "px"; shape.style.top = top + "px";
    if (full) delete shape.dataset.crop; else shape.dataset.crop = JSON.stringify(crop);
    delete shape.dataset.fit;
    applyEffects(shape);
    if (typeof updateProperties === "function") updateProperties();
    updateSelectionBox();
    syncImageTools();
    recordHistory();
    showNotification("Corte aplicado (a imagem original continua intacta; use “Restaurar corte”).");
}

function resetImageCrop() {
    const shape = selectedShape;
    if (!shape || shape.dataset.type !== "image" || isLocked(shape)) return;
    if (cropState) cancelImageCrop();
    const crop = parseImageCrop(shape);
    if (!crop) { showNotification("Esta imagem não está cortada."); return; }
    const F = fullImageRect(shape);
    const sx = shape.dataset.flipX === "true" ? -1 : 1, sy = shape.dataset.flipY === "true" ? -1 : 1;
    const a = (Number(shape.dataset.rotation) || 0) * Math.PI / 180;
    const lx = (F.x + F.w / 2) * sx, ly = (F.y + F.h / 2) * sy;
    shape.style.left = ((parseFloat(shape.style.left) || 0) + lx * Math.cos(a) - ly * Math.sin(a)) + "px";
    shape.style.top = ((parseFloat(shape.style.top) || 0) + lx * Math.sin(a) + ly * Math.cos(a)) + "px";
    shape.style.width = F.w + "px"; shape.style.height = F.h + "px";
    delete shape.dataset.crop;
    applyEffects(shape);
    if (typeof updateProperties === "function") updateProperties();
    updateSelectionBox();
    syncImageTools();
    recordHistory();
    showNotification("Corte removido: imagem inteira de volta.");
}

// ----- painel -----
const imageTools = document.getElementById("imageTools");
function syncCropButtons() {
    const on = Boolean(cropState);
    ["imageCropApply", "imageCropCancel"].forEach(function(id) { const el = document.getElementById(id); if (el) el.hidden = !on; });
    const start = document.getElementById("imageCropStart"); if (start) start.hidden = on;
    const reset = document.getElementById("imageCropReset");
    if (reset) reset.hidden = on || !(selectedShape && selectedShape.dataset.type === "image" && parseImageCrop(selectedShape));
}

function buildImageAdjustRows() {
    const host = document.getElementById("imageAdjustRows");
    if (!host || host.childElementCount) return;
    IMAGE_ADJUST_FIELDS.forEach(function(f) {
        const row = document.createElement("div"); row.className = "adjust-row";
        const label = document.createElement("label"); label.textContent = f.label;
        const input = document.createElement("input"); input.type = "range"; input.min = f.min; input.max = f.max; input.value = f.def; input.dataset.adjust = f.key;
        input.id = "imgAdj_" + f.key;
        label.htmlFor = input.id;
        const value = document.createElement("span"); value.className = "value"; value.dataset.adjustValue = f.key;
        row.appendChild(label); row.appendChild(input); row.appendChild(value);
        host.appendChild(row);
        input.addEventListener("input", function() {
            if (!selectedShape || selectedShape.dataset.type !== "image" || isLocked(selectedShape)) return;
            const adj = parseImageAdjust(selectedShape);
            adj[f.key] = Number(input.value);
            writeImageAdjust(selectedShape, adj);
            applyImageState(selectedShape);
            value.textContent = input.value + f.unit;
            scheduleHistory();
        });
        input.addEventListener("dblclick", function() { input.value = f.def; input.dispatchEvent(new Event("input", { bubbles: true })); });
    });
}

function syncImageTools() {
    if (!imageTools) return;
    const isImage = Boolean(selectedShape && selectedShape.dataset.type === "image");
    imageTools.hidden = !isImage;
    if (!isImage) return;
    buildImageAdjustRows();
    const adj = parseImageAdjust(selectedShape);
    IMAGE_ADJUST_FIELDS.forEach(function(f) {
        const input = document.getElementById("imgAdj_" + f.key);
        if (!input) return;
        if (document.activeElement !== input) input.value = adj[f.key];
        const value = imageTools.querySelector('[data-adjust-value="' + f.key + '"]');
        if (value) value.textContent = adj[f.key] + f.unit;
    });
    syncCropButtons();
}

function applyImagePreset(name) {
    const shape = selectedShape;
    if (!shape || shape.dataset.type !== "image" || isLocked(shape) || !IMAGE_PRESETS[name]) return;
    const adj = {};
    IMAGE_ADJUST_FIELDS.forEach(function(f) { adj[f.key] = f.def; });
    Object.keys(IMAGE_PRESETS[name]).forEach(function(k) { adj[k] = IMAGE_PRESETS[name][k]; });
    writeImageAdjust(shape, adj);
    applyImageState(shape);
    syncImageTools();
    recordHistory();
}

if (imageTools) {
    document.getElementById("imageCropStart").addEventListener("click", function() { startImageCrop(); });
    document.getElementById("imageCropApply").addEventListener("click", applyImageCrop);
    document.getElementById("imageCropCancel").addEventListener("click", cancelImageCrop);
    document.getElementById("imageCropReset").addEventListener("click", resetImageCrop);
    document.getElementById("imageAdjustReset").addEventListener("click", function() { applyImagePreset("none"); });
    imageTools.querySelectorAll("[data-image-preset]").forEach(function(btn) {
        btn.addEventListener("click", function() { applyImagePreset(btn.dataset.imagePreset); });
    });
}
window.addEventListener("keydown", function(event) {
    if (!cropState) return;
    if (event.key === "Enter") { event.preventDefault(); applyImageCrop(); }
    else if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); cancelImageCrop(); }
}, true);

(function wrapForImages() {
    const baseSync = syncEffectsPanel;
    syncEffectsPanel = function() { baseSync.apply(this, arguments); syncImageTools(); };
    const baseBox = updateSelectionBox;
    updateSelectionBox = function() {
        if (cropState && selectedShape !== cropState.shape) endCropUI();
        baseBox.apply(this, arguments);
        if (cropState) selectionBox.hidden = true; // durante o corte, só as alças de corte aparecem
    };
})();

// ==========================================
// MÁSCARAS: CORTE POR FORMA E MÁSCARA DE OPACIDADE (Etapa 15)
// ==========================================
// Máscara de corte: a forma de cima recorta a de baixo (qualquer tipo de elemento). Nada é apagado:
//   dataset.mask       = contorno da máscara em coordenadas do elemento (0..1, pode passar das bordas)
//   dataset.maskSource = a forma original (para "Soltar máscara")
// Máscara de opacidade: dataset.fade = {angle,start,end} esmaece o elemento ao longo de um eixo.
const MASKABLE_TYPES = ["rectangle", "square", "circle", "hexagon", "path"];

function maskOutlinePixels(shape) {
    if (shape.dataset.type === "path") {
        const pp = pathToCanvasPixels(shape);
        if (!pp.closed && !(pp.sub && pp.sub.length)) pp.closed = true;
        return pp;
    }
    const kappa = 0.5522847498;
    const w = shape.offsetWidth, h = shape.offsetHeight;
    const a = (Number(shape.dataset.rotation) || 0) * Math.PI / 180;
    const rot = function(x, y) { return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; };
    const cx = parseFloat(shape.style.left) || 0, cy = parseFloat(shape.style.top) || 0;
    const sx = shape.dataset.flipX === "true" ? -1 : 1, sy = shape.dataset.flipY === "true" ? -1 : 1;
    const P = function(lx, ly) { const r = rot(lx * sx, ly * sy); return [cx + r[0], cy + r[1]]; };
    const V = function(dx, dy) { return rot(dx * sx, dy * sy); };
    const corner = function(lx, ly) { const p = P(lx, ly); return { x: p[0], y: p[1], i: null, o: null, smooth: false }; };
    const type = shape.dataset.type;
    if (type === "rectangle" || type === "square") return { closed: true, nodes: [corner(-w / 2, -h / 2), corner(w / 2, -h / 2), corner(w / 2, h / 2), corner(-w / 2, h / 2)] };
    if (type === "hexagon") return { closed: true, nodes: [[-.25, -.5], [.25, -.5], [.5, 0], [.25, .5], [-.25, .5], [-.5, 0]].map(function(q) { return corner(q[0] * w, q[1] * h); }) };
    if (type === "circle") {
        const A = w / 2, B = h / 2;
        const sm = function(lx, ly, ix, iy, ox, oy) { const p = P(lx, ly); return { x: p[0], y: p[1], i: V(ix, iy), o: V(ox, oy), smooth: true }; };
        return { closed: true, nodes: [sm(0, -B, -A * kappa, 0, A * kappa, 0), sm(A, 0, 0, -B * kappa, 0, B * kappa), sm(0, B, A * kappa, 0, -A * kappa, 0), sm(-A, 0, 0, B * kappa, 0, -B * kappa)] };
    }
    return null;
}

// contorno em pixels da prancheta -> coordenadas normalizadas do elemento alvo
function pixelPathToLocal(pp, target) {
    const W = target.offsetWidth || 1, H = target.offsetHeight || 1;
    const cx = parseFloat(target.style.left) || 0, cy = parseFloat(target.style.top) || 0;
    const a = (Number(target.dataset.rotation) || 0) * Math.PI / 180;
    const cos = Math.cos(a), sin = Math.sin(a);
    const sx = target.dataset.flipX === "true" ? -1 : 1, sy = target.dataset.flipY === "true" ? -1 : 1;
    const vec = function(dx, dy) { return [(dx * cos + dy * sin) * sx / W, (-dx * sin + dy * cos) * sy / H]; };
    const conv = function(p) {
        return {
            closed: true,
            nodes: p.nodes.map(function(n) {
                const v = vec(n.x - cx, n.y - cy);
                return { x: v[0] + 0.5, y: v[1] + 0.5, i: n.i ? vec(n.i[0], n.i[1]) : null, o: n.o ? vec(n.o[0], n.o[1]) : null, smooth: Boolean(n.smooth) };
            })
        };
    };
    const out = conv(pp);
    if (pp.sub && pp.sub.length) out.sub = pp.sub.map(conv);
    return out;
}

function maskPathD(mask, w, h, ox, oy) {
    const parts = [pathToD(mask, w, h, ox, oy)];
    (mask.sub || []).forEach(function(s) { parts.push(pathToD(s, w, h, ox, oy)); });
    return parts.join(" ");
}
function parseMask(shape) {
    try { const m = JSON.parse(shape.dataset.mask || "null"); if (m && Array.isArray(m.nodes) && m.nodes.length >= 2) return m; } catch (error) { /* sem máscara */ }
    return null;
}
function parseFade(shape) {
    try {
        const f = JSON.parse(shape.dataset.fade || "null");
        if (f && isFinite(f.angle)) return { angle: Number(f.angle), start: Math.max(0, Math.min(99, Number(f.start) || 0)), end: Math.max(1, Math.min(100, isFinite(Number(f.end)) ? Number(f.end) : 100)) };
    } catch (error) { /* sem máscara de opacidade */ }
    return null;
}
function fadeGradient(f) {
    const end = Math.max(f.end, f.start + 1);
    return { type: "linear", angle: f.angle, stops: [{ o: f.start / 100, c: "#ffffff", a: 1 }, { o: end / 100, c: "#ffffff", a: 0 }] };
}

function applyShapeMasks(shape) {
    const layers = [];
    const mask = parseMask(shape), fade = parseFade(shape);
    if (mask) {
        const svg = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1 1' preserveAspectRatio='none'><path d='" + maskPathD(mask, 1, 1, 0, 0) + "' fill='black' fill-rule='evenodd'/></svg>";
        layers.push('url("data:image/svg+xml,' + encodeURIComponent(svg) + '")');
    }
    if (fade) layers.push("linear-gradient(" + fade.angle + "deg, #000 " + fade.start + "%, transparent " + Math.max(fade.end, fade.start + 1) + "%)");
    const s = shape.style;
    if (!layers.length) {
        ["maskImage", "webkitMaskImage", "maskSize", "webkitMaskSize", "maskRepeat", "webkitMaskRepeat", "maskComposite", "webkitMaskComposite"].forEach(function(k) { s[k] = ""; });
        return;
    }
    const joined = layers.join(", ");
    const sizes = layers.map(function() { return "100% 100%"; }).join(", ");
    const repeats = layers.map(function() { return "no-repeat"; }).join(", ");
    s.maskImage = joined; s.webkitMaskImage = joined;
    s.maskSize = sizes; s.webkitMaskSize = sizes;
    s.maskRepeat = repeats; s.webkitMaskRepeat = repeats;
    if (layers.length > 1) { s.maskComposite = "intersect"; s.webkitMaskComposite = "source-in"; } else { s.maskComposite = ""; s.webkitMaskComposite = ""; }
}

// Exportação: envolve o que foi gerado para o elemento (a partir de shapeStart) com clipPath e/ou mask.
function wrapShapeMasksSVG(shape, markup, transform, w, h, uid) {
    const mask = parseMask(shape), fade = parseFade(shape);
    let out = markup;
    if (mask) {
        const id = "mk" + uid;
        out = '<clipPath id="' + id + '"><path d="' + maskPathD(mask, w, h, -w / 2, -h / 2) + '" clip-rule="evenodd" transform="' + transform + '"/></clipPath><g clip-path="url(#' + id + ')">' + out + "</g>";
    }
    if (fade) {
        const gid = "mg" + uid, mid = "mm" + uid;
        out = "<defs>" + gradientMarkup(fadeGradient(fade), gid, w, h, 0, 0, "") + '<mask id="' + mid + '" maskUnits="userSpaceOnUse" x="-100000" y="-100000" width="200000" height="200000"><rect x="' + (-w / 2) + '" y="' + (-h / 2) + '" width="' + w + '" height="' + h + '" fill="url(#' + gid + ')" transform="' + transform + '"/></mask></defs><g mask="url(#' + mid + ')">' + out + "</g>";
    }
    return out;
}

function createClippingMask() {
    const list = selectionInOrder();
    if (list.length !== 2) { showNotification("Selecione exatamente 2 elementos: a forma de cima vira a máscara do de baixo."); return; }
    const target = list[0], source = list[1];
    if (isLocked(target) || isLocked(source)) { showNotification("Destrave os elementos para criar a máscara."); return; }
    if (MASKABLE_TYPES.indexOf(source.dataset.type) === -1) { showNotification("A forma de cima precisa ser retângulo, quadrado, círculo, hexágono ou caminho."); return; }
    if (source.dataset.type === "path" && source.dataset.fillNone === "true") { showNotification("O caminho usado como máscara precisa ter preenchimento (forma fechada)."); return; }
    if (parseMask(target)) { showNotification("Este elemento já tem máscara: solte-a antes de criar outra."); return; }
    const pp = maskOutlinePixels(source);
    if (!pp) { showNotification("Não foi possível obter o contorno da forma de cima."); return; }
    const item = shapeToItem(source, 0);
    item.layer = source.dataset.layer;
    target.dataset.mask = JSON.stringify(pixelPathToLocal(pp, target));
    target.dataset.maskSource = JSON.stringify(item);
    source.remove();
    normalizeLayers();
    applyEffects(target);
    selectShape(target);
    recordHistory();
    showNotification("Máscara de corte criada. O original da forma foi guardado: use “Soltar máscara” para recuperá-lo.");
}

function releaseClippingMask(shape) {
    shape = shape || selectedShape;
    if (!shape || !shape.dataset.mask) { showNotification("O elemento selecionado não tem máscara de corte."); return; }
    if (isLocked(shape)) return;
    let restored = null;
    try {
        const item = JSON.parse(shape.dataset.maskSource || "null");
        if (item) { item.layer = (Number(shape.dataset.layer) || 1) + 1; restored = createShape(item); }
    } catch (error) { restored = null; }
    delete shape.dataset.mask; delete shape.dataset.maskSource;
    applyEffects(shape);
    normalizeLayers();
    if (restored) setExtraSelection([shape, restored]); else selectShape(shape);
    recordHistory();
    showNotification(restored ? "Máscara solta: a forma voltou acima do elemento." : "Máscara removida.");
}

function setFade(shape, f) {
    if (!f) delete shape.dataset.fade; else shape.dataset.fade = JSON.stringify(f);
    applyEffects(shape);
}

// ----- painel -----
const maskTools = document.getElementById("maskTools");
function syncMaskTools() {
    if (!maskTools) return;
    const s = selectedShape;
    const single = Boolean(s) && !extraSelection.size;
    maskTools.hidden = !single;
    if (!single) return;
    document.getElementById("maskRelease").hidden = !s.dataset.mask;
    const f = parseFade(s);
    const enable = document.getElementById("fadeEnable");
    enable.checked = Boolean(f);
    document.getElementById("fadeControls").hidden = !f;
    if (f) {
        [["fadeAngle", f.angle], ["fadeStart", f.start], ["fadeEnd", f.end]].forEach(function(pair) {
            const el = document.getElementById(pair[0]);
            if (document.activeElement !== el) el.value = pair[1];
            const label = document.getElementById(pair[0] + "Value"); if (label) label.textContent = pair[1] + (pair[0] === "fadeAngle" ? "°" : " %");
        });
    }
}
if (maskTools) {
    document.getElementById("maskRelease").addEventListener("click", function() { releaseClippingMask(); });
    document.getElementById("fadeEnable").addEventListener("change", function(event) {
        if (!selectedShape || isLocked(selectedShape)) { event.target.checked = false; return; }
        setFade(selectedShape, event.target.checked ? { angle: 180, start: 40, end: 100 } : null);
        syncMaskTools(); recordHistory();
    });
    ["fadeAngle", "fadeStart", "fadeEnd"].forEach(function(id) {
        document.getElementById(id).addEventListener("input", function() {
            if (!selectedShape || isLocked(selectedShape)) return;
            setFade(selectedShape, { angle: Number(document.getElementById("fadeAngle").value), start: Number(document.getElementById("fadeStart").value), end: Number(document.getElementById("fadeEnd").value) });
            syncMaskTools(); scheduleHistory();
        });
    });
}
document.getElementById("maskCreate").addEventListener("click", createClippingMask);

(function wrapForMasks() {
    const baseSync = syncEffectsPanel;
    syncEffectsPanel = function() { baseSync.apply(this, arguments); syncMaskTools(); };
})();

// ==========================================
// IMAGENS: REMOVER FUNDO POR COR E VETORIZAR (Etapa 15) — tudo local, sem serviços externos
// ==========================================
function loadImageElement(src) {
    return new Promise(function(resolve, reject) {
        const img = new Image();
        img.onload = function() { resolve(img); };
        img.onerror = function() { reject(new Error("não foi possível ler a imagem")); };
        img.src = src;
    });
}

// Remove o fundo ligado às bordas que tenha cor parecida com a dos cantos (varinha mágica por inundação).
// Altera os pixels da imagem (PNG novo); o Ctrl+Z devolve a original.
async function removeImageBackground() {
    const shape = selectedShape;
    if (!shape || shape.dataset.type !== "image" || isLocked(shape)) return;
    const value = await studioPrompt({
        title: "Remover fundo por cor",
        message: "Apaga o fundo conectado às bordas que tenha cor parecida com a dos cantos. Tolerância de 0 a 100 (maior apaga mais). Esta ação altera os pixels da imagem; Ctrl+Z desfaz.",
        input: { label: "Tolerância", value: "25", maxLength: 3, requiredMessage: "Informe um número de 0 a 100." },
        confirmText: "Remover fundo"
    });
    if (value === null) return;
    const tol = Math.max(0, Math.min(100, Number(String(value).replace(",", ".")) || 0));
    try {
        const img = await loadImageElement(shape.dataset.src);
        const w = img.naturalWidth, h = img.naturalHeight;
        if (w * h > 16000000) { showNotification("Imagem grande demais para esta operação (máx. 16 megapixels)."); return; }
        const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
        const ctx = cv.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0);
        let data;
        try { data = ctx.getImageData(0, 0, w, h); } catch (error) { showNotification("Esta imagem veio de fora e o navegador não deixa editar os pixels. Importe o arquivo do computador."); return; }
        const px = data.data;
        const corner = function(x, y) { const k = (y * w + x) * 4; return [px[k], px[k + 1], px[k + 2], px[k + 3]]; };
        const corners = [corner(0, 0), corner(w - 1, 0), corner(0, h - 1), corner(w - 1, h - 1)];
        const ref = corners[0];
        const maxDist = 441.6729559;
        const dist = function(k) {
            if (px[k + 3] < 8) return 0;
            return Math.sqrt((px[k] - ref[0]) * (px[k] - ref[0]) + (px[k + 1] - ref[1]) * (px[k + 1] - ref[1]) + (px[k + 2] - ref[2]) * (px[k + 2] - ref[2])) / maxDist * 100;
        };
        const bg = new Uint8Array(w * h);
        const stack = [];
        const push = function(x, y) { const i = y * w + x; if (!bg[i] && dist(i * 4) <= tol) { bg[i] = 1; stack.push(i); } };
        for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
        for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
        while (stack.length) {
            const i = stack.pop(), x = i % w, y = (i - x) / w;
            if (x > 0) push(x - 1, y); if (x < w - 1) push(x + 1, y);
            if (y > 0) push(x, y - 1); if (y < h - 1) push(x, y + 1);
        }
        let removed = 0;
        const feather = Math.max(2, tol * 0.4);
        const out = new Uint8ClampedArray(px);
        for (let i = 0; i < w * h; i++) {
            if (bg[i]) { out[i * 4 + 3] = 0; removed++; continue; }
            const x = i % w, y = (i - x) / w;
            const nearBg = (x > 0 && bg[i - 1]) || (x < w - 1 && bg[i + 1]) || (y > 0 && bg[i - w]) || (y < h - 1 && bg[i + w]);
            if (nearBg) {
                const d = dist(i * 4);
                if (d < tol + feather) out[i * 4 + 3] = Math.round(px[i * 4 + 3] * Math.max(0, Math.min(1, (d - tol) / feather)));
            }
        }
        if (!removed) { showNotification("Nenhum fundo parecido com a cor dos cantos foi encontrado. Aumente a tolerância."); return; }
        if (removed === w * h) { showNotification("A tolerância apagaria a imagem inteira. Diminua o valor."); return; }
        data.data.set(out);
        ctx.putImageData(data, 0, 0);
        const newSrc = cv.toDataURL("image/png");
        if (!(await confirmImageFitsStorage(newSrc, shape.dataset.src))) return;
        recordHistory();
        shape.dataset.src = newSrc;
        const el = shape.querySelector(":scope > img");
        if (el) el.src = newSrc;
        applyEffects(shape);
        recordHistory();
        showNotification("Fundo removido (" + Math.round(removed / (w * h) * 100) + "% da imagem). Ctrl+Z desfaz.");
    } catch (error) {
        showNotification("Não foi possível remover o fundo: " + (error && error.message ? error.message : "erro"));
    }
}

// Vetoriza as áreas escuras da imagem (como ela aparece, com corte e ajustes) em caminhos editáveis.
async function vectorizeSelectedImage() {
    const shape = selectedShape;
    if (!shape || shape.dataset.type !== "image" || isLocked(shape)) return;
    const value = await studioPrompt({
        title: "Vetorizar imagem (preto e branco)",
        message: "Transforma as áreas escuras da imagem em formas vetoriais editáveis (bom para logos e desenhos de traço). Limite de 0 a 100: maior = mais áreas viram forma. A imagem original é mantida.",
        input: { label: "Limite claro/escuro", value: "50", maxLength: 3, requiredMessage: "Informe um número de 0 a 100." },
        confirmText: "Vetorizar"
    });
    if (value === null) return;
    const threshold = Math.max(1, Math.min(99, Number(String(value).replace(",", ".")) || 50)) / 100 * 255;
    try {
        const img = await loadImageElement(shape.dataset.src);
        const W = parseFloat(shape.style.width) || shape.offsetWidth, H = parseFloat(shape.style.height) || shape.offsetHeight;
        const scale = Math.min(2, 700 / Math.max(W, H));
        const cw = Math.max(2, Math.round(W * scale)), ch = Math.max(2, Math.round(H * scale));
        const cv = document.createElement("canvas"); cv.width = cw; cv.height = ch;
        const ctx = cv.getContext("2d", { willReadFrequently: true });
        ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, cw, ch);
        const crop = parseImageCrop(shape);
        const filter = imageFilterCSS(parseImageAdjust(shape));
        if (filter) ctx.filter = filter;
        if (crop) ctx.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight, -crop.x / crop.w * cw, -crop.y / crop.h * ch, cw / crop.w, ch / crop.h);
        else {
            const nw = img.naturalWidth, nh = img.naturalHeight;
            const s = shape.dataset.fit === "cover" ? Math.max(cw / nw, ch / nh) : Math.min(cw / nw, ch / nh);
            ctx.drawImage(img, (cw - nw * s) / 2, (ch - nh * s) / 2, nw * s, nh * s);
        }
        ctx.filter = "none";
        let data;
        try { data = ctx.getImageData(0, 0, cw, ch).data; } catch (error) { showNotification("Esta imagem veio de fora e o navegador não deixa ler os pixels. Importe o arquivo do computador."); return; }
        const mask = new Uint8Array(cw * ch);
        let on = 0;
        for (let i = 0; i < cw * ch; i++) {
            const a = data[i * 4 + 3] / 255;
            const lum = (0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2]) * a + 255 * (1 - a);
            if (lum < threshold) { mask[i] = 1; on++; }
        }
        if (!on) { showNotification("Nenhuma área escura neste limite. Aumente o valor."); return; }
        if (on === cw * ch) { showNotification("A imagem inteira ficou escura neste limite. Diminua o valor."); return; }
        const cx = parseFloat(shape.style.left) || 0, cy = parseFloat(shape.style.top) || 0;
        const a = (Number(shape.dataset.rotation) || 0) * Math.PI / 180;
        const fx = shape.dataset.flipX === "true" ? -1 : 1, fy = shape.dataset.flipY === "true" ? -1 : 1;
        const place = function(pts) {
            return pts.map(function(p) {
                const lx = (p[0] - cx) * fx, ly = (p[1] - cy) * fy;
                return [cx + lx * Math.cos(a) - ly * Math.sin(a), cy + lx * Math.sin(a) + ly * Math.cos(a)];
            });
        };
        const regions = maskToRegions(mask, cw, ch, cx - W / 2, cy - H / 2, scale);
        const created = [];
        regions.slice(0, 400).forEach(function(region) {
            const outer = polygonToPath(place(region.pts));
            if (outer.nodes.length < 2) return;
            outer.sub = region.holes.map(function(hp) { return polygonToPath(place(hp)); }).filter(function(sub) { return sub.nodes.length > 1; });
            const made = createPathShapeFromPixels(outer, { color: "#000000", fillNone: false, strokeWidth: 0, strokeColor: "#000000", silent: true });
            made.dataset.layer = String((Number(shape.dataset.layer) || 2) + 1);
            created.push(made);
        });
        if (!created.length) { showNotification("Não foi possível formar contornos (a imagem tem só ruído neste limite)."); return; }
        created.forEach(function(made) { canvas.appendChild(made); });
        normalizeLayers();
        setExtraSelection(created);
        recordHistory();
        showNotification("Vetorização concluída: " + created.length + (created.length === 1 ? " forma editável" : " formas editáveis") + " acima da imagem (aproximação por curvas).");
    } catch (error) {
        showNotification("Não foi possível vetorizar: " + (error && error.message ? error.message : "erro"));
    }
}
if (document.getElementById("imageRemoveBg")) {
    document.getElementById("imageRemoveBg").addEventListener("click", removeImageBackground);
    document.getElementById("imageVectorize").addEventListener("click", vectorizeSelectedImage);
}

// ==========================================
// TIPOGRAFIA AVANÇADA E ESTILOS DE TEXTO (Etapa 16)
// ==========================================
// Propriedades extras dos textos adicionais (dataset): wordSpacing, paragraphSpacing, kerning ("none"),
// textStroke/textStrokeColor, underline, strike, textTransform. Valem só para textos (não para o título principal).
const TEXT_STYLE_KEYS = ["fontFamily", "fontSize", "fontWeight", "italic", "letterSpacing", "lineHeight", "textAlign", "color",
    "wordSpacing", "paragraphSpacing", "kerning", "textStroke", "textStrokeColor", "underline", "strike", "textTransform"];
const TEXT_STYLES_KEY = "studioDesignTextStyles";

function renderTextContent(shape) {
    const text = shape.dataset.text || "";
    const spacing = Number(shape.dataset.paragraphSpacing) || 0;
    if (spacing > 0 && text.indexOf("\n") !== -1) {
        shape.textContent = "";
        const lines = text.split("\n");
        const lh = Number(shape.dataset.lineHeight) > 0 ? Number(shape.dataset.lineHeight) : 1.15;
        lines.forEach(function(line, index) {
            const para = document.createElement("div");
            para.className = "text-para";
            para.textContent = line;
            if (!line) para.style.minHeight = "calc(1em * " + lh + ")";
            if (index < lines.length - 1) para.style.marginBottom = spacing + "px";
            shape.appendChild(para);
        });
    } else {
        shape.textContent = text || " ";
    }
}

function applyTextExtras(shape) {
    if (!shape || shape.dataset.type !== "text") return;
    const d = shape.dataset, s = shape.style;
    s.wordSpacing = Number(d.wordSpacing) ? d.wordSpacing + "px" : "";
    s.fontKerning = d.kerning === "none" ? "none" : "";
    const sw = Number(d.textStroke) || 0;
    s.webkitTextStroke = sw > 0 ? sw + "px " + (d.textStrokeColor || "#000000") : "";
    const deco = [];
    if (d.underline === "true") deco.push("underline");
    if (d.strike === "true") deco.push("line-through");
    s.textDecoration = deco.join(" ");
    s.textTransform = ["uppercase", "lowercase", "capitalize"].indexOf(d.textTransform) !== -1 ? d.textTransform : "";
    renderTextContent(shape);
}

// Aplica todas as propriedades do dataset ao CSS (usado ao aplicar um estilo salvo).
function applyAllTextStyles(shape) {
    const d = shape.dataset, s = shape.style;
    s.fontFamily = d.fontFamily || "Arial";
    s.fontSize = (d.fontSize || "32") + "px";
    s.fontWeight = d.fontWeight || "400";
    s.fontStyle = d.italic === "true" ? "italic" : "normal";
    s.letterSpacing = (d.letterSpacing || "0") + "px";
    s.textAlign = d.textAlign || "center";
    if (Number(d.lineHeight) > 0) s.lineHeight = d.lineHeight; else s.lineHeight = "";
    s.color = d.color || "#6633ff";
    applyTextExtras(shape);
}

function textExtraSVGAttrs(shape) {
    const d = shape.dataset;
    let out = "";
    if (Number(d.wordSpacing)) out += ' word-spacing="' + Number(d.wordSpacing) + '"';
    if (d.kerning === "none") out += ' style="font-kerning:none"';
    const sw = Number(d.textStroke) || 0;
    if (sw > 0) out += ' stroke="' + escapeXML(d.textStrokeColor || "#000000") + '" stroke-width="' + sw + '" stroke-linejoin="miter"';
    const deco = [];
    if (d.underline === "true") deco.push("underline");
    if (d.strike === "true") deco.push("line-through");
    if (deco.length) out += ' text-decoration="' + deco.join(" ") + '"';
    return out;
}
function applyTextTransformString(shape, text) {
    const mode = shape.dataset.textTransform;
    if (mode === "uppercase") return text.toUpperCase();
    if (mode === "lowercase") return text.toLowerCase();
    if (mode === "capitalize") return text.replace(/(^|\s)(\S)/g, function(m, a, b) { return a + b.toUpperCase(); });
    return text;
}

// ----- fontes disponíveis neste computador -----
function isFontInstalled(name) {
    const probe = document.createElement("canvas").getContext("2d");
    const sample = "mmmmmmmmmmlliWW@#09";
    const width = function(font) { probe.font = "64px " + font; return probe.measureText(sample).width; };
    return ["monospace", "serif", "sans-serif"].some(function(base) { return width('"' + name + '", ' + base) !== width(base); });
}
(function populateFonts() {
    const select = document.getElementById("textFont");
    if (!select) return;
    const existing = Array.prototype.map.call(select.options, function(o) { return o.value; });
    const group = document.createElement("optgroup");
    group.label = "Outras fontes deste computador";
    ["Segoe UI", "Calibri", "Cambria", "Candara", "Consolas", "Constantia", "Corbel", "Franklin Gothic Medium", "Gill Sans", "Helvetica", "Helvetica Neue",
        "Futura", "Optima", "Baskerville", "Didot", "Garamond", "Rockwell", "Century Gothic", "Book Antiqua", "Arial Black", "Comic Sans MS",
        "Brush Script MT", "DejaVu Sans", "DejaVu Serif", "Liberation Sans", "Liberation Serif", "Noto Sans", "Noto Serif", "Ubuntu", "Roboto", "Open Sans", "Montserrat", "Lato"
    ].forEach(function(name) {
        if (existing.indexOf(name) !== -1) return;
        if (!isFontInstalled(name)) return;
        const option = document.createElement("option");
        option.value = name; option.textContent = name; option.style.fontFamily = name;
        group.appendChild(option);
    });
    ["sans-serif", "serif", "monospace", "cursive"].forEach(function(name) {
        const option = document.createElement("option");
        option.value = name; option.textContent = name === "sans-serif" ? "Sem serifa (padrão do sistema)" : name === "serif" ? "Com serifa (padrão do sistema)" : name === "monospace" ? "Monoespaçada (padrão do sistema)" : "Cursiva (padrão do sistema)";
        group.appendChild(option);
    });
    if (group.children.length) select.appendChild(group);
})();

// ----- controles -----
const textExtraControls = document.getElementById("textExtraControls");
const TEXT_EXTRA_FIELDS = [
    ["textWordSpacing", "wordSpacing", "input", function(el) { return el.value === "0" ? "" : el.value; }, " px"],
    ["textParagraphSpacing", "paragraphSpacing", "input", function(el) { return el.value === "0" ? "" : el.value; }, " px"],
    ["textStrokeWidth", "textStroke", "input", function(el) { return el.value === "0" ? "" : el.value; }, " px"],
    ["textStrokeColor", "textStrokeColor", "input", function(el) { return el.value; }, ""],
    ["textKerning", "kerning", "change", function(el) { return el.checked ? "" : "none"; }, ""],
    ["textUnderline", "underline", "change", function(el) { return el.checked ? "true" : ""; }, ""],
    ["textStrike", "strike", "change", function(el) { return el.checked ? "true" : ""; }, ""],
    ["textTransform", "textTransform", "change", function(el) { return el.value; }, ""]
];
function setTextExtra(key, value) {
    const targets = selectionInOrder().filter(function(s) { return s.dataset.type === "text" && !isLocked(s); });
    if (!targets.length) return;
    targets.forEach(function(shape) {
        if (value === "" || value === undefined) delete shape.dataset[key]; else shape.dataset[key] = String(value);
        applyTextExtras(shape);
    });
    updateSelectionBox();
    scheduleHistory();
}
function syncTextExtraControls() {
    if (!textExtraControls) return;
    const isText = Boolean(selectedShape && selectedShape.dataset.type === "text");
    textExtraControls.hidden = !isText;
    if (!isText) return;
    const d = selectedShape.dataset;
    document.getElementById("textWordSpacing").value = d.wordSpacing || 0;
    document.getElementById("textWordSpacingValue").textContent = (d.wordSpacing || 0) + " px";
    document.getElementById("textParagraphSpacing").value = d.paragraphSpacing || 0;
    document.getElementById("textParagraphSpacingValue").textContent = (d.paragraphSpacing || 0) + " px";
    document.getElementById("textStrokeWidth").value = d.textStroke || 0;
    document.getElementById("textStrokeWidthValue").textContent = (d.textStroke || 0) + " px";
    document.getElementById("textStrokeColor").value = d.textStrokeColor || "#000000";
    document.getElementById("textKerning").checked = d.kerning !== "none";
    document.getElementById("textUnderline").checked = d.underline === "true";
    document.getElementById("textStrike").checked = d.strike === "true";
    document.getElementById("textTransform").value = d.textTransform || "";
    refreshTextStyleList();
}
if (textExtraControls) {
    TEXT_EXTRA_FIELDS.forEach(function(f) {
        const el = document.getElementById(f[0]);
        el.addEventListener(f[2], function() {
            setTextExtra(f[1], f[3](el));
            const label = document.getElementById(f[0] + "Value");
            if (label) label.textContent = el.value + f[4];
        });
    });
}

// ----- estilos de texto reutilizáveis (ficam neste navegador) -----
function loadTextStyles() {
    try {
        const list = JSON.parse(localStorage.getItem(TEXT_STYLES_KEY) || "[]");
        if (!Array.isArray(list)) return [];
        return list.filter(function(s) { return s && typeof s.id === "string" && s.props && typeof s.props === "object"; }).slice(0, 40)
            .map(function(s) { return { id: s.id, name: String(s.name || "Estilo").slice(0, 40), props: s.props }; });
    } catch (error) { return []; }
}
function saveTextStyles(list) {
    try { localStorage.setItem(TEXT_STYLES_KEY, JSON.stringify(list)); return true; }
    catch (error) { showNotification("Não foi possível salvar os estilos neste navegador."); return false; }
}
function captureTextStyle(shape) {
    const props = {};
    TEXT_STYLE_KEYS.forEach(function(k) { if (shape.dataset[k] !== undefined && shape.dataset[k] !== "") props[k] = shape.dataset[k]; });
    return props;
}
function refreshTextStyleList() {
    const select = document.getElementById("textStyleSelect");
    if (!select) return;
    const keep = select.value;
    select.innerHTML = "";
    const list = loadTextStyles();
    const none = document.createElement("option"); none.value = ""; none.textContent = list.length ? "— escolher estilo —" : "(nenhum estilo salvo)";
    select.appendChild(none);
    list.forEach(function(st) { const o = document.createElement("option"); o.value = st.id; o.textContent = st.name; select.appendChild(o); });
    if (list.some(function(s) { return s.id === keep; })) select.value = keep;
}
function applyTextStyleToSelection(id) {
    const style = loadTextStyles().find(function(s) { return s.id === id; });
    const targets = selectionInOrder().filter(function(s) { return s.dataset.type === "text" && !isLocked(s); });
    if (!style) { showNotification("Escolha um estilo da lista."); return; }
    if (!targets.length) { showNotification("Selecione um texto para aplicar o estilo."); return; }
    targets.forEach(function(shape) {
        TEXT_STYLE_KEYS.forEach(function(k) { if (k === "fontSize" && false) return; delete shape.dataset[k]; });
        Object.keys(style.props).forEach(function(k) { if (TEXT_STYLE_KEYS.indexOf(k) !== -1) shape.dataset[k] = String(style.props[k]).slice(0, 80); });
        if (!shape.dataset.fontFamily) shape.dataset.fontFamily = "Arial";
        if (!shape.dataset.fontSize) shape.dataset.fontSize = "32";
        applyAllTextStyles(shape);
    });
    updateTextProperties(); syncTextExtraControls(); updateSelectionBox(); renderLayers();
    recordHistory();
    showNotification("Estilo “" + style.name + "” aplicado a " + targets.length + (targets.length === 1 ? " texto." : " textos."));
}
if (document.getElementById("textStyleSave")) {
    document.getElementById("textStyleSave").addEventListener("click", async function() {
        if (!selectedShape || selectedShape.dataset.type !== "text") { showNotification("Selecione um texto para salvar o estilo."); return; }
        const list = loadTextStyles();
        if (list.length >= 40) { showNotification("Limite de 40 estilos."); return; }
        const name = await studioPrompt({ title: "Novo estilo de texto", message: "Guarda fonte, tamanho, cor, espaçamentos e contorno deste texto para reutilizar.", input: { label: "Nome do estilo", value: "Estilo " + (list.length + 1), maxLength: 40, requiredMessage: "Informe um nome." }, confirmText: "Salvar estilo" });
        if (name === null) return;
        const id = "ts" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
        list.push({ id: id, name: name.trim() || "Estilo", props: captureTextStyle(selectedShape) });
        if (saveTextStyles(list)) { refreshTextStyleList(); document.getElementById("textStyleSelect").value = id; showNotification("Estilo salvo."); }
    });
    document.getElementById("textStyleApply").addEventListener("click", function() { applyTextStyleToSelection(document.getElementById("textStyleSelect").value); });
    document.getElementById("textStyleUpdate").addEventListener("click", function() {
        const id = document.getElementById("textStyleSelect").value;
        if (!selectedShape || selectedShape.dataset.type !== "text" || !id) { showNotification("Escolha um estilo e selecione um texto."); return; }
        const list = loadTextStyles();
        const style = list.find(function(s) { return s.id === id; });
        if (!style) return;
        style.props = captureTextStyle(selectedShape);
        if (saveTextStyles(list)) showNotification("Estilo “" + style.name + "” atualizado com as propriedades deste texto.");
    });
    document.getElementById("textStyleDelete").addEventListener("click", async function() {
        const id = document.getElementById("textStyleSelect").value;
        const list = loadTextStyles();
        const style = list.find(function(s) { return s.id === id; });
        if (!style) { showNotification("Escolha um estilo para excluir."); return; }
        const yes = await studioConfirm({ title: "Excluir estilo", message: "Excluir o estilo “" + style.name + "”? Os textos já formatados não mudam.", confirmText: "Excluir" });
        if (!yes) return;
        saveTextStyles(list.filter(function(s) { return s.id !== id; }));
        refreshTextStyleList();
    });
}

(function wrapForTypography() {
    const baseUpdate = updateTextProperties;
    updateTextProperties = function() { baseUpdate.apply(this, arguments); syncTextExtraControls(); };
})();

// ==========================================
// TEXTO EM CURVAS (Etapa 16)
// ==========================================
// O navegador não entrega os contornos das letras. Por isso o texto é desenhado exatamente como será exportado
// (mesma rotina do SVG), em alta resolução, e o contorno das letras é vetorizado em curvas de Bézier.
// Resultado: uma forma editável por letra (com furos), agrupadas — aproximação de ~0,25 px, sem hinting da fonte.
let textOutlineBusy = false;
async function convertTextToOutlines(shape) {
    shape = shape || selectedShape;
    if (textOutlineBusy) return;
    if (!shape || shape.dataset.type !== "text" || isLocked(shape)) { showNotification("Selecione um texto para converter em curvas."); return; }
    if (!(shape.dataset.text || "").trim()) { showNotification("O texto está vazio."); return; }
    textOutlineBusy = true;
    const saved = { shapes: [], logo: logoPreview.style.display, transparent: transparentBackground.checked, stroke: shape.dataset.textStroke, selected: selectedShape };
    try {
        const artW = parseInt(canvas.dataset.artboardWidth || canvas.clientWidth), artH = parseInt(canvas.dataset.artboardHeight || canvas.clientHeight);
        const scale = Math.max(1, Math.min(4, 4096 / Math.max(artW, artH)));
        const bounds = getSelectionBounds([shape]);
        const margin = Math.ceil((parseFloat(shape.dataset.fontSize) || 32) * 0.6) + 4;
        const x0 = Math.max(0, Math.floor(bounds.left - margin)), y0 = Math.max(0, Math.floor(bounds.top - margin));
        const x1 = Math.min(artW, Math.ceil(bounds.right + margin)), y1 = Math.min(artH, Math.ceil(bounds.bottom + margin));
        const sw = x1 - x0, sh = y1 - y0;
        if (sw < 2 || sh < 2) { showNotification("O texto está fora da prancheta."); return; }
        // só este texto, sem fundo e sem o contorno (o contorno do texto não entra nas letras)
        getOrderedShapes().forEach(function(s) { if (s !== shape && s.dataset.hidden !== "true") { s.dataset.hidden = "true"; saved.shapes.push(s); } });
        logoPreview.style.display = "none";
        transparentBackground.checked = true;
        delete shape.dataset.textStroke;
        const svg = createSVG();
        const img = await loadImageElement("data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg));
        const cv = document.createElement("canvas");
        cv.width = Math.round(sw * scale); cv.height = Math.round(sh * scale);
        const ctx = cv.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, x0, y0, sw, sh, 0, 0, cv.width, cv.height);
        const data = ctx.getImageData(0, 0, cv.width, cv.height).data;
        const mask = new Uint8Array(cv.width * cv.height);
        let on = 0;
        for (let i = 0; i < mask.length; i++) if (data[i * 4 + 3] > 127) { mask[i] = 1; on++; }
        if (!on) { showNotification("Não foi possível desenhar o texto para converter."); return; }
        const regions = maskToRegions(mask, cv.width, cv.height, x0, y0, scale);
        const color = shape.dataset.color || "#000000";
        const layer = Number(shape.dataset.layer) || 2;
        const name = (shape.dataset.text || "Texto").split("\n")[0].slice(0, 24);
        const created = [];
        regions.slice(0, 600).forEach(function(region) {
            const outer = polygonToPath(region.pts);
            if (outer.nodes.length < 2) return;
            outer.sub = region.holes.map(polygonToPath).filter(function(sub) { return sub.nodes.length > 1; });
            const made = createPathShapeFromPixels(outer, { color: color, fillNone: false, strokeWidth: 0, strokeColor: color, silent: true });
            made.dataset.layer = String(layer);
            created.push(made);
        });
        if (!created.length) { showNotification("Nenhum contorno foi encontrado."); return; }
        // restaura o estado temporário antes de mexer na estrutura
        saved.shapes.forEach(function(s) { delete s.dataset.hidden; });
        saved.shapes = [];
        if (saved.stroke !== undefined) shape.dataset.textStroke = saved.stroke;
        logoPreview.style.display = saved.logo; // antes de gravar o histórico, senão Ctrl+Z exigia dois cliques
        transparentBackground.checked = saved.transparent;
        created.forEach(function(made) { shape.parentNode.insertBefore(made, shape); });
        shape.remove();
        normalizeLayers();
        if (created.length > 1) {
            const gid = newGroupId();
            created.forEach(function(made, k) { made.dataset.group = gid; made.dataset.name = name + " · " + (k + 1); });
        } else created[0].dataset.name = name;
        setExtraSelection(created);
        recordHistory();
        showNotification("Texto convertido em " + created.length + (created.length === 1 ? " curva editável" : " curvas editáveis (agrupadas)") + ". Ctrl+Z desfaz.");
    } catch (error) {
        showNotification("Não foi possível converter o texto: " + (error && error.message ? error.message : "erro"));
    } finally {
        saved.shapes.forEach(function(s) { delete s.dataset.hidden; });
        if (saved.stroke !== undefined && shape.isConnected) shape.dataset.textStroke = saved.stroke;
        logoPreview.style.display = saved.logo;
        transparentBackground.checked = saved.transparent;
        textOutlineBusy = false;
    }
}
if (document.getElementById("textToOutlines")) document.getElementById("textToOutlines").addEventListener("click", function() { convertTextToOutlines(); });

// ==========================================
// TEXTO EM CAMINHO E TEXTO DENTRO DE FORMA (Etapa 16)
// ==========================================
// dataset.textMode = "path" | "area"; dataset.textGeom = contorno (caminho normalizado 0..1 na caixa do texto).
// O texto é desenhado como SVG; o MESMO trecho de SVG (textSvgInner) é usado no editor e na exportação.
//   path: o texto acompanha a curva (textPath). Alinhamento = esquerda/centro/direita do caminho.
//   area: o texto quebra linhas conforme a largura disponível dentro da forma.
// A geometria é uma cópia: editar depois o caminho/forma original não move o texto (use "Voltar a texto normal" e refaça).
let textSvgCounter = 0;

function parseTextGeom(shape) {
    try { const g = JSON.parse(shape.dataset.textGeom || "null"); if (g && Array.isArray(g.nodes) && g.nodes.length >= 2) return g; } catch (error) { /* sem geometria */ }
    return null;
}
function reversePathModel(path) {
    const nodes = path.nodes.slice().reverse().map(function(n) { return Object.assign({}, n, { i: n.o || null, o: n.i || null }); });
    return Object.assign({}, path, { nodes: nodes });
}
function scalePathModel(path, w, h) {
    const conv = function(p) {
        return { closed: Boolean(p.closed), nodes: p.nodes.map(function(n) {
            return { x: n.x * w, y: n.y * h, i: n.i ? [n.i[0] * w, n.i[1] * h] : null, o: n.o ? [n.o[0] * w, n.o[1] * h] : null, smooth: n.smooth };
        }) };
    };
    const out = conv(path);
    if (path.sub && path.sub.length) out.sub = path.sub.map(conv);
    return out;
}

let textProbe = null;
function measureTextString(shape, str) {
    if (!textProbe) {
        textProbe = document.createElement("span");
        textProbe.style.cssText = "position:fixed;left:-99999px;top:0;white-space:pre;visibility:hidden;pointer-events:none";
        document.body.appendChild(textProbe);
    }
    const d = shape.dataset, s = textProbe.style;
    s.fontFamily = d.fontFamily || "Arial"; s.fontSize = (d.fontSize || "32") + "px"; s.fontWeight = d.fontWeight || "400";
    s.fontStyle = d.italic === "true" ? "italic" : "normal"; s.letterSpacing = (d.letterSpacing || "0") + "px";
    s.wordSpacing = (Number(d.wordSpacing) || 0) + "px"; s.fontKerning = d.kerning === "none" ? "none" : "";
    textProbe.textContent = str;
    return textProbe.getBoundingClientRect().width;
}

// Intervalos [x0,x1] dentro do polígono na altura y (regra par-ímpar).
function scanIntervals(polys, y) {
    const xs = [];
    polys.forEach(function(poly) {
        for (let k = 0; k < poly.length; k++) {
            const a = poly[k], b = poly[(k + 1) % poly.length];
            if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
        }
    });
    xs.sort(function(p, q) { return p - q; });
    const out = [];
    for (let k = 0; k + 1 < xs.length; k += 2) if (xs[k + 1] - xs[k] > 0.5) out.push([xs[k], xs[k + 1]]);
    return out;
}
function intersectIntervals(A, B) {
    const out = [];
    A.forEach(function(a) { B.forEach(function(b) { const lo = Math.max(a[0], b[0]), hi = Math.min(a[1], b[1]); if (hi - lo > 0.5) out.push([lo, hi]); }); });
    return out;
}

// Quebra o texto dentro da forma. Devolve { lines:[{text,x,y,anchor}], overflow:boolean }.
function layoutTextInArea(shape, W, H) {
    const geom = parseTextGeom(shape);
    if (!geom) return { lines: [], overflow: false };
    const px = scalePathModel(geom, W, H);
    const polys = [flattenDense(px, 1.5)].concat((px.sub || []).map(function(s) { return flattenDense(Object.assign({ closed: true }, s), 1.5); }));
    const size = parseFloat(shape.dataset.fontSize) || 32;
    const lhRatio = Number(shape.dataset.lineHeight) > 0 ? Number(shape.dataset.lineHeight) : 1.2;
    const lh = size * lhRatio;
    const para = Number(shape.dataset.paragraphSpacing) || 0;
    const align = shape.dataset.textAlign || "center";
    const text = applyTextTransformString(shape, shape.dataset.text || "");
    const paragraphs = text.split("\n");
    const lines = [];
    let y = 0, overflow = false;
    const place = function(str, interval) {
        const x = align === "left" ? interval[0] : align === "right" ? interval[1] : (interval[0] + interval[1]) / 2;
        lines.push({ text: str, x: x, y: y + lh / 2, anchor: align === "left" ? "start" : align === "right" ? "end" : "middle" });
    };
    const bestInterval = function(top) {
        const a = scanIntervals(polys, top + lh * 0.2), b = scanIntervals(polys, top + lh * 0.8);
        const both = intersectIntervals(a, b).sort(function(p, q) { return (q[1] - q[0]) - (p[1] - p[0]); });
        return both[0] || null;
    };
    for (let pi = 0; pi < paragraphs.length && !overflow; pi++) {
        const words = paragraphs[pi].split(/ +/).filter(function(w) { return w.length; });
        if (!words.length) { y += lh; if (y > H) overflow = true; continue; }
        let wi = 0;
        while (wi < words.length) {
            // procura a próxima altura que tenha espaço
            let interval = null;
            while (y + lh <= H + 0.5) { interval = bestInterval(y); if (interval && interval[1] - interval[0] >= size * 0.6) break; interval = null; y += lh / 2; }
            if (!interval) { overflow = true; break; }
            const avail = interval[1] - interval[0];
            let line = words[wi];
            if (measureTextString(shape, line) > avail) {
                // palavra maior que a largura: corta por letras
                let cut = line.length;
                while (cut > 1 && measureTextString(shape, line.slice(0, cut)) > avail) cut--;
                words[wi] = line.slice(cut);
                line = line.slice(0, cut);
                if (!words[wi]) wi++;
                place(line, interval); y += lh;
                continue;
            }
            wi++;
            while (wi < words.length && measureTextString(shape, line + " " + words[wi]) <= avail) { line += " " + words[wi]; wi++; }
            place(line, interval);
            y += lh;
        }
        y += para;
    }
    return { lines: lines, overflow: overflow };
}

function textPresentationAttrs(shape) {
    const d = shape.dataset;
    return 'xml:space="preserve" fill="' + escapeXML(d.color || "#000000") + '" font-family="' + escapeXML(d.fontFamily || "Arial") + '" font-size="' + (parseFloat(d.fontSize) || 32) +
        '" font-weight="' + escapeXML(d.fontWeight || "400") + '" font-style="' + (d.italic === "true" ? "italic" : "normal") + '" letter-spacing="' + (parseFloat(d.letterSpacing) || 0) + '"' + textExtraSVGAttrs(shape);
}

// SVG interno em coordenadas da caixa do texto (origem no canto superior esquerdo). Devolve { markup, overflow }.
function textSvgInner(shape, W, H, uid) {
    const mode = shape.dataset.textMode;
    const geom = parseTextGeom(shape);
    if (!geom) return { markup: "", overflow: false };
    const attrs = textPresentationAttrs(shape);
    if (mode === "path") {
        const model = shape.dataset.textPathFlip === "true" ? reversePathModel(geom) : geom;
        const id = "tp" + uid;
        const align = shape.dataset.textAlign || "center";
        const base = align === "left" ? 0 : align === "right" ? 100 : 50;
        const shift = Number(shape.dataset.textPathOffset) || 0;
        const anchor = align === "left" ? "start" : align === "right" ? "end" : "middle";
        const content = escapeXML(applyTextTransformString(shape, (shape.dataset.text || "").replace(/\n/g, " ")));
        return {
            markup: '<defs><path id="' + id + '" d="' + pathToD(model, W, H, 0, 0) + '"/></defs><text ' + attrs + ' text-anchor="' + anchor + '"><textPath href="#' + id + '" startOffset="' + (base + shift) + '%">' + content + "</textPath></text>",
            overflow: false
        };
    }
    const layout = layoutTextInArea(shape, W, H);
    const out = layout.lines.map(function(l) {
        return '<text x="' + Math.round(l.x * 100) / 100 + '" y="' + Math.round(l.y * 100) / 100 + '" text-anchor="' + l.anchor + '" dominant-baseline="central" ' + attrs + ">" + escapeXML(l.text) + "</text>";
    }).join("");
    return { markup: out, overflow: layout.overflow };
}

let textModeObserver = null;
function renderTextSvg(shape) {
    const W = parseFloat(shape.style.width) || shape.offsetWidth || 100, H = parseFloat(shape.style.height) || shape.offsetHeight || 60;
    textSvgCounter++;
    const inner = textSvgInner(shape, W, H, "e" + textSvgCounter);
    shape.textContent = "";
    shape.classList.add("text-svg-mode");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "text-svg");
    svg.setAttribute("width", W); svg.setAttribute("height", H);
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.style.cssText = "position:absolute;left:0;top:0;overflow:visible;pointer-events:none";
    svg.innerHTML = inner.markup;
    shape.appendChild(svg);
    shape.dataset.textOverflow = inner.overflow ? "true" : "";
    if (!inner.overflow) delete shape.dataset.textOverflow;
    if (!textModeObserver && typeof ResizeObserver !== "undefined") {
        textModeObserver = new ResizeObserver(function(entries) {
            entries.forEach(function(entry) {
                const s = entry.target;
                if (s.dataset.textMode && s.isConnected && !s.__textRendering) {
                    const svg = s.querySelector(":scope > svg.text-svg");
                    const w = parseFloat(s.style.width) || 0, h = parseFloat(s.style.height) || 0;
                    if (!svg || Math.abs((Number(svg.getAttribute("width")) || 0) - w) > 0.4 || Math.abs((Number(svg.getAttribute("height")) || 0) - h) > 0.4) {
                        s.__textRendering = true; renderTextSvg(s); s.__textRendering = false;
                    }
                }
            });
        });
    }
    if (textModeObserver) textModeObserver.observe(shape);
    if (shape === selectedShape) syncTextModeControls();
}

(function wrapRenderTextContent() {
    const base = renderTextContent;
    renderTextContent = function(shape) {
        if (shape.dataset.textMode && parseTextGeom(shape)) { renderTextSvg(shape); return; }
        shape.classList.remove("text-svg-mode");
        base(shape);
    };
})();

function textGeomFromPixels(pp, box) {
    const conv = function(p) {
        return { closed: Boolean(p.closed), nodes: p.nodes.map(function(n) {
            return { x: (n.x - box.left) / box.w, y: (n.y - box.top) / box.h, i: n.i ? [n.i[0] / box.w, n.i[1] / box.h] : null, o: n.o ? [n.o[0] / box.w, n.o[1] / box.h] : null, smooth: Boolean(n.smooth) };
        }) };
    };
    const out = conv(pp);
    if (pp.sub && pp.sub.length) out.sub = pp.sub.map(conv);
    return out;
}

function setTextMode(textShape, mode, pp, bounds) {
    const w = Math.max(20, bounds.w), h = Math.max(20, bounds.h);
    const box = { left: bounds.cx - w / 2, top: bounds.cy - h / 2, w: w, h: h };
    textShape.dataset.textMode = mode;
    textShape.dataset.textGeom = JSON.stringify(textGeomFromPixels(pp, box));
    delete textShape.dataset.textPathFlip; delete textShape.dataset.textPathOffset;
    textShape.dataset.rotation = "0"; textShape.style.setProperty("--rotation", "0deg");
    delete textShape.dataset.flipX; delete textShape.dataset.flipY;
    textShape.style.setProperty("--flip-x", "1"); textShape.style.setProperty("--flip-y", "1");
    textShape.style.width = w + "px"; textShape.style.height = h + "px";
    textShape.style.left = bounds.cx + "px"; textShape.style.top = bounds.cy + "px";
    renderTextContent(textShape);
}

function pickTextAndShape(kind) {
    const list = selectionInOrder();
    if (list.length !== 2) { showNotification("Selecione 2 elementos: o texto e " + (kind === "path" ? "o caminho" : "a forma") + " (Shift+clique)."); return null; }
    const text = list.find(function(s) { return s.dataset.type === "text"; });
    const other = list.find(function(s) { return s !== text; });
    if (!text || !other || other.dataset.type === "text") { showNotification("Selecione 1 texto e 1 " + (kind === "path" ? "caminho." : "forma.")); return null; }
    if (isLocked(text) || isLocked(other)) { showNotification("Destrave os elementos."); return null; }
    return { text: text, other: other };
}

function createTextOnPath() {
    const pick = pickTextAndShape("path");
    if (!pick) return;
    if (pick.other.dataset.type !== "path") { showNotification("Para texto em caminho, o segundo elemento precisa ser um caminho (use a Caneta/Bézier ou converta a forma em caminho)."); return; }
    const pp = pathToCanvasPixels(pick.other);
    const b = pathBounds(pp);
    pp.sub = null;
    setTextMode(pick.text, "path", pp, { w: b.w, h: b.h, cx: (b.minX + b.maxX) / 2, cy: (b.minY + b.maxY) / 2 });
    afterTextModeChange(pick.text);
    showNotification("Texto no caminho criado. O caminho original foi mantido na prancheta (oculte ou apague se não quiser vê-lo).");
}

function createTextInShape() {
    const pick = pickTextAndShape("area");
    if (!pick) return;
    const src = pick.other;
    if (MASKABLE_TYPES.indexOf(src.dataset.type) === -1) { showNotification("A forma precisa ser retângulo, quadrado, círculo, hexágono ou caminho."); return; }
    const pp = maskOutlinePixels(src);
    if (!pp) { showNotification("Não foi possível obter o contorno da forma."); return; }
    pp.closed = true;
    const b = getSelectionBounds([src]);
    if ((Number(pick.text.dataset.fontSize) || 32) > Math.min(b.right - b.left, b.bottom - b.top)) showNotification("Dica: o texto é maior que a forma; reduza o tamanho da fonte.");
    setTextMode(pick.text, "area", pp, { w: b.right - b.left, h: b.bottom - b.top, cx: (b.left + b.right) / 2, cy: (b.top + b.bottom) / 2 });
    if (!pick.text.dataset.textAlign || pick.text.dataset.textAlign === "left") pick.text.dataset.textAlign = "center";
    renderTextContent(pick.text);
    afterTextModeChange(pick.text);
    showNotification(pick.text.dataset.textOverflow ? "Texto dentro da forma criado, mas parte do texto não coube (reduza a fonte ou aumente a forma)." : "Texto dentro da forma criado. A forma original foi mantida.");
}

function afterTextModeChange(shape) {
    normalizeLayers();
    selectShape(shape);
    updateSelectionBox();
    renderLayers();
    recordHistory();
}

function releaseTextMode(shape) {
    shape = shape || selectedShape;
    if (!shape || !shape.dataset.textMode) return;
    delete shape.dataset.textMode; delete shape.dataset.textGeom; delete shape.dataset.textPathFlip; delete shape.dataset.textPathOffset; delete shape.dataset.textOverflow;
    if (textModeObserver) textModeObserver.unobserve(shape);
    shape.classList.remove("text-svg-mode");
    shape.style.width = "auto"; shape.style.height = "auto";
    renderTextContent(shape);
    updateSelectionBox(); syncTextExtraControls(); renderLayers();
    recordHistory();
    showNotification("O elemento voltou a ser um texto normal.");
}

function syncTextModeControls() {
    const box = document.getElementById("textModeControls");
    if (!box) return;
    const s = selectedShape;
    const mode = s && s.dataset.type === "text" ? s.dataset.textMode : "";
    box.hidden = !mode;
    if (!mode) return;
    document.getElementById("textPathOnly").hidden = mode !== "path";
    document.getElementById("textModeInfo").textContent = mode === "path"
        ? "Texto em caminho. O alinhamento (esquerda/centro/direita) define onde ele começa."
        : (s.dataset.textOverflow ? "⚠ Parte do texto não coube na forma." : "Texto dentro da forma: quebra as linhas conforme o espaço.");
    document.getElementById("textPathOffset").value = s.dataset.textPathOffset || 0;
    document.getElementById("textPathOffsetValue").textContent = (s.dataset.textPathOffset || 0) + " %";
    document.getElementById("textPathFlip").checked = s.dataset.textPathFlip === "true";
}
if (document.getElementById("textModeControls")) {
    document.getElementById("textModeRelease").addEventListener("click", function() { releaseTextMode(); });
    document.getElementById("textPathOffset").addEventListener("input", function(e) {
        if (!selectedShape || !selectedShape.dataset.textMode) return;
        if (e.target.value === "0") delete selectedShape.dataset.textPathOffset; else selectedShape.dataset.textPathOffset = e.target.value;
        renderTextContent(selectedShape); syncTextModeControls(); scheduleHistory();
    });
    document.getElementById("textPathFlip").addEventListener("change", function(e) {
        if (!selectedShape || !selectedShape.dataset.textMode) return;
        if (e.target.checked) selectedShape.dataset.textPathFlip = "true"; else delete selectedShape.dataset.textPathFlip;
        renderTextContent(selectedShape); recordHistory();
    });
}
document.getElementById("textOnPathBtn").addEventListener("click", createTextOnPath);
document.getElementById("textInShapeBtn").addEventListener("click", createTextInShape);

(function wrapForTextModes() {
    const baseUpdate = updateTextProperties;
    updateTextProperties = function() { baseUpdate.apply(this, arguments); syncTextModeControls(); };
})();

// ==========================================
// CAMADAS E PRANCHETAS (Etapa 17)
// ==========================================
// 17a Modos de mesclagem (dataset.blend → mix-blend-mode, exportado como style no grupo do elemento).
// 17b Pastas de camadas: um grupo com nome, que pode ser recolhido, ocultado e travado de uma vez.
// 17c Várias pranchetas: cada uma é uma "página" completa (tamanho, fundo, elementos). A aberta é o estado normal do
//     editor; as demais ficam guardadas (com imagens por referência) dentro do projeto. Desfazer/refazer atravessam
//     trocas de prancheta porque o histórico guarda o projeto inteiro.

// ----- 17a: mesclagem -----
const BLEND_MODES = [["normal", "Normal"], ["multiply", "Multiplicar"], ["screen", "Tela"], ["overlay", "Sobrepor"], ["darken", "Escurecer"], ["lighten", "Clarear"],
    ["color-dodge", "Subexposição de cor"], ["color-burn", "Superexposição de cor"], ["hard-light", "Luz direta"], ["soft-light", "Luz suave"],
    ["difference", "Diferença"], ["exclusion", "Exclusão"]];
function validBlend(value) { return BLEND_MODES.some(function(m) { return m[0] === value && value !== "normal"; }) ? value : ""; }
function applyBlend(shape) { shape.style.mixBlendMode = validBlend(shape.dataset.blend); }

(function setupBlendUI() {
    const select = document.getElementById("shapeBlend");
    if (!select) return;
    BLEND_MODES.forEach(function(m) { const o = document.createElement("option"); o.value = m[0]; o.textContent = m[1]; select.appendChild(o); });
    select.addEventListener("change", function() {
        const targets = selectionInOrder().filter(function(s) { return !isLocked(s); });
        if (!targets.length) return;
        targets.forEach(function(shape) {
            const v = validBlend(select.value);
            if (v) shape.dataset.blend = v; else delete shape.dataset.blend;
            applyBlend(shape);
        });
        recordHistory();
    });
    const baseUpdate = updateCommonPanel;
    updateCommonPanel = function() {
        baseUpdate.apply(this, arguments);
        if (selectedShape) select.value = validBlend(selectedShape.dataset.blend) || "normal";
    };
})();

// ----- estado: pastas e pranchetas -----
let folderMeta = {}; // idDoGrupo -> { name, collapsed }
let pagesList = []; // [{ id, name, data }]  data = estado (com referências de imagem) das pranchetas fechadas; null na aberta
let activePageIndex = 0;
const getPageState = getProjectState;
const baseTokenizeState = tokenizeState;

tokenizeState = function(state) {
    baseTokenizeState(state);
    (state.pages || []).forEach(function(page) { if (page && page.state) baseTokenizeState(page.state); });
    return state;
};
(function wrapStateHelpers() {
    const baseCollect = collectImageKeys;
    collectImageKeys = function(state) {
        const keys = baseCollect(state);
        (state.pages || []).forEach(function(page) {
            if (page && page.state) baseCollect(page.state).forEach(function(k) { if (keys.indexOf(k) === -1) keys.push(k); });
        });
        return keys;
    };
    const baseExpand = expandState;
    expandState = function(state) {
        baseExpand(state);
        (state.pages || []).forEach(function(page) { if (page && page.state) baseExpand(page.state); });
        return state;
    };
})();

function pagesForState() {
    return pagesList.map(function(p, i) { return { id: p.id, name: p.name, state: i === activePageIndex ? null : p.data }; });
}
getProjectState = function() {
    const state = getPageState();
    const used = new Set(getOrderedShapes().map(function(s) { return s.dataset.group; }).filter(Boolean));
    const folders = {};
    Object.keys(folderMeta).forEach(function(id) { if (used.has(id)) folders[id] = folderMeta[id]; });
    if (Object.keys(folders).length) state.folders = folders;
    if (pagesList.length > 1) { state.pages = pagesForState(); state.activePage = activePageIndex; }
    return state;
};

(function wrapRestore() {
    const baseRestore = restoreState;
    restoreState = function(stateString) {
        const state = JSON.parse(stateString);
        const pages = Array.isArray(state.pages) ? state.pages : null;
        const activeIndex = Number(state.activePage) || 0;
        const rest = Object.assign({}, state);
        delete rest.pages; delete rest.activePage;
        baseRestore(JSON.stringify(rest));
        folderMeta = {};
        if (state.folders && typeof state.folders === "object") {
            Object.keys(state.folders).forEach(function(id) {
                const f = state.folders[id];
                if (f && typeof f === "object") folderMeta[id] = { name: String(f.name || "Pasta").slice(0, 40), collapsed: Boolean(f.collapsed) };
            });
        }
        if (pages && pages.length > 1) {
            pagesList = pages.slice(0, 20).map(function(p, i) {
                let data = null;
                if (i !== Math.min(activeIndex, pages.length - 1) && p.state) { data = JSON.parse(JSON.stringify(p.state)); baseTokenizeState(data); }
                return { id: String(p.id || newPageId()), name: String(p.name || "Prancheta " + (i + 1)).slice(0, 40), data: data };
            });
            activePageIndex = Math.min(activeIndex, pagesList.length - 1);
        } else { pagesList = []; activePageIndex = 0; }
        renderLayers();
        renderPagesBar();
    };
})();

// ----- 17b: pastas -----
function folderMembers(id) { return getOrderedShapes().filter(function(s) { return s.dataset.group === id; }); }
async function createFolderFromSelection() {
    const sel = getSelectedShapes();
    if (sel.length < 1) { showNotification("Selecione os elementos que vão para a pasta."); return; }
    const existing = sel.find(function(s) { return s.dataset.group && folderMeta[s.dataset.group]; });
    if (existing && sel.every(function(s) { return s.dataset.group === existing.dataset.group; })) { showNotification("Estes elementos já formam uma pasta."); return; }
    const name = await studioPrompt({ title: "Nova pasta de camadas", message: "Os elementos selecionados ficam juntos (como em um grupo) e podem ser recolhidos, ocultados e travados de uma vez.", input: { label: "Nome da pasta", value: "Pasta " + (Object.keys(folderMeta).length + 1), maxLength: 40, requiredMessage: "Informe um nome." }, confirmText: "Criar pasta" });
    if (name === null) return;
    const id = newGroupId();
    sel.forEach(function(s) { s.dataset.group = id; });
    folderMeta[id] = { name: name.trim() || "Pasta", collapsed: false };
    refreshSelectionUI(); renderLayers();
    recordHistory();
    showNotification("Pasta criada.");
}

(function wrapLayersForFolders() {
    const base = renderLayers;
    renderLayers = function() {
        base.apply(this, arguments);
        const rows = Array.prototype.slice.call(layersList.querySelectorAll(".layer-item"));
        const placed = {};
        rows.forEach(function(row) {
            const shape = row._shape;
            const id = shape && shape.dataset.group;
            if (!id || !folderMeta[id]) return;
            const meta = folderMeta[id];
            if (!placed[id]) {
                const members = folderMembers(id);
                const head = document.createElement("div");
                head.className = "layer-folder";
                head.dataset.folder = id;
                const caret = document.createElement("span"); caret.className = "folder-caret"; caret.textContent = meta.collapsed ? "▸" : "▾"; caret.title = meta.collapsed ? "Expandir" : "Recolher";
                const icon = document.createElement("span"); icon.textContent = "📁";
                const name = document.createElement("span"); name.className = "folder-name"; name.textContent = meta.name + " (" + members.length + ")";
                const allHidden = members.every(function(s) { return s.dataset.hidden === "true"; });
                const allLocked = members.every(function(s) { return isLocked(s); });
                const eye = document.createElement("span"); eye.className = "folder-btn"; eye.setAttribute("role", "button"); eye.textContent = allHidden ? "🚫" : "👁"; eye.title = allHidden ? "Exibir a pasta" : "Ocultar a pasta";
                const lock = document.createElement("span"); lock.className = "folder-btn"; lock.setAttribute("role", "button"); lock.textContent = allLocked ? "🔒" : "🔓"; lock.title = allLocked ? "Destravar a pasta" : "Travar a pasta";
                head.append(caret, icon, name, eye, lock);
                caret.addEventListener("click", function(e) { e.stopPropagation(); meta.collapsed = !meta.collapsed; renderLayers(); recordHistory(); });
                eye.addEventListener("click", function(e) { e.stopPropagation(); folderMembers(id).forEach(function(s) { setHidden(s, !allHidden); }); renderLayers(); recordHistory(); });
                lock.addEventListener("click", function(e) { e.stopPropagation(); setLocked(folderMembers(id), !allLocked); refreshSelectionUI(); renderLayers(); recordHistory(); });
                head.addEventListener("click", function() { selectWithGroup(members[members.length - 1]); renderLayers(); });
                head.addEventListener("dblclick", async function(e) {
                    if (e.target !== name) return;
                    const value = await studioPrompt({ title: "Renomear pasta", input: { label: "Nome", value: meta.name, maxLength: 40, requiredMessage: "Informe um nome." }, confirmText: "Renomear" });
                    if (value === null) return;
                    meta.name = value.trim() || meta.name; renderLayers(); recordHistory();
                });
                row.parentNode.insertBefore(head, row);
                placed[id] = head;
            }
            // coloca a linha logo abaixo do cabeçalho / do último membro já colocado
            let anchor = placed[id];
            while (anchor.nextSibling && anchor.nextSibling.classList && anchor.nextSibling.classList.contains("in-folder") && anchor.nextSibling.dataset.folderOf === id) anchor = anchor.nextSibling;
            if (anchor.nextSibling !== row) anchor.parentNode.insertBefore(row, anchor.nextSibling);
            row.classList.add("in-folder"); row.dataset.folderOf = id;
            row.style.display = meta.collapsed ? "none" : "";
        });
    };
})();

// ----- 17c: pranchetas -----
// Projeto novo (ou modelo): volta a ter uma única prancheta e nenhuma pasta.
function resetPagesAndFolders() {
    pagesList = []; activePageIndex = 0; folderMeta = {};
    if (typeof renderPagesBar === "function") renderPagesBar();
}
function newPageId() { return "pg" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
function ensurePages() {
    if (!pagesList.length) { pagesList = [{ id: newPageId(), name: "Prancheta 1", data: null }]; activePageIndex = 0; }
}

function activatePage(index, opts) {
    opts = opts || {};
    ensurePages();
    if (index < 0 || index >= pagesList.length) return false;
    if (index === activePageIndex && opts.save !== false) return false;
    selectShape(null);
    if (typeof cancelImageCrop === "function") cancelImageCrop();
    flushHistory();
    const previousIndex = activePageIndex;
    const previousData = pagesList[previousIndex] ? pagesList[previousIndex].data : null;
    if (opts.save !== false) pagesList[previousIndex].data = baseTokenizeState(getPageState());
    const target = pagesList[index];
    const data = target.data;
    if (!data) { return false; }
    const keepNames = logoName.value, keepColors = globalColors.map(function(c) { return Object.assign({}, c); });
    activePageIndex = index; target.data = null;
    const next = Object.assign({}, JSON.parse(JSON.stringify(data)), { name: keepNames, globalColors: keepColors, pages: pagesForState(), activePage: index });
    try {
        restoreState(JSON.stringify(next));
    } catch (error) {
        activePageIndex = previousIndex; target.data = data;
        if (opts.save !== false && pagesList[previousIndex]) pagesList[previousIndex].data = previousData;
        showNotification("Não foi possível abrir essa prancheta: " + (error && error.message ? error.message : "erro"));
        return false;
    }
    return true;
}
function switchPage(index) {
    if (activatePage(index)) { recordHistory(); markCleanIfNeeded(); }
}
function markCleanIfNeeded() { /* a troca de prancheta é uma alteração do projeto: o histórico já registra */ }

function addPage(duplicate) {
    ensurePages();
    if (pagesList.length >= 20) { showNotification("Limite de 20 pranchetas."); return; }
    flushHistory();
    const current = baseTokenizeState(getPageState());
    pagesList[activePageIndex].data = current;
    const data = JSON.parse(JSON.stringify(current));
    let name;
    if (duplicate) name = pagesList[activePageIndex].name.slice(0, 32) + " cópia";
    else { data.shapes = []; data.logoHidden = true; name = "Prancheta " + (pagesList.length + 1); }
    pagesList.splice(activePageIndex + 1, 0, { id: newPageId(), name: name, data: data });
    selectShape(null);
    const target = pagesList[activePageIndex + 1];
    const keepNames = logoName.value, keepColors = globalColors.slice();
    const newIndex = activePageIndex + 1;
    activePageIndex = newIndex; target.data = null;
    restoreState(JSON.stringify(Object.assign({}, data, { name: keepNames, globalColors: keepColors, pages: pagesForState(), activePage: newIndex })));
    recordHistory();
    showNotification(duplicate ? "Prancheta duplicada." : "Nova prancheta criada.");
}

async function deleteActivePage() {
    ensurePages();
    if (pagesList.length < 2) { showNotification("O projeto precisa de pelo menos uma prancheta."); return; }
    const yes = await studioConfirm({ title: "Excluir prancheta", message: "Excluir a prancheta “" + pagesList[activePageIndex].name + "” e tudo o que há nela? Ctrl+Z desfaz.", confirmText: "Excluir", danger: true });
    if (!yes) return;
    flushHistory();
    const removed = activePageIndex;
    pagesList.splice(removed, 1);
    const newIndex = Math.min(removed, pagesList.length - 1);
    const target = pagesList[newIndex];
    const data = target.data;
    target.data = null; activePageIndex = newIndex;
    selectShape(null);
    const keepNames = logoName.value, keepColors = globalColors.slice();
    const st = Object.assign({}, JSON.parse(JSON.stringify(data)), { name: keepNames, globalColors: keepColors, pages: pagesForState(), activePage: newIndex });
    if (pagesList.length === 1) { delete st.pages; delete st.activePage; }
    restoreState(JSON.stringify(st));
    recordHistory();
    showNotification("Prancheta excluída.");
}

function moveActivePage(delta) {
    if (pagesList.length < 2) return;
    const to = activePageIndex + delta;
    if (to < 0 || to >= pagesList.length) return;
    const item = pagesList.splice(activePageIndex, 1)[0];
    pagesList.splice(to, 0, item);
    activePageIndex = to;
    renderPagesBar();
    recordHistory();
}

async function renameActivePage() {
    ensurePages();
    const value = await studioPrompt({ title: "Renomear prancheta", input: { label: "Nome", value: pagesList[activePageIndex].name, maxLength: 40, requiredMessage: "Informe um nome." }, confirmText: "Renomear" });
    if (value === null) return;
    pagesList[activePageIndex].name = value.trim() || pagesList[activePageIndex].name;
    renderPagesBar(); recordHistory();
}

function renderPagesBar() {
    const bar = document.getElementById("pagesTabs");
    if (!bar) return;
    bar.innerHTML = "";
    const list = pagesList.length ? pagesList : [{ name: "Prancheta 1" }];
    list.forEach(function(page, i) {
        const tab = document.createElement("button");
        tab.type = "button"; tab.className = "page-tab" + (i === activePageIndex ? " active" : "");
        tab.textContent = page.name; tab.dataset.page = String(i);
        tab.title = "Abrir esta prancheta (duplo clique renomeia)";
        tab.addEventListener("click", function() { switchPage(i); });
        tab.addEventListener("dblclick", function() { if (i === activePageIndex) renameActivePage(); });
        bar.appendChild(tab);
    });
    const many = pagesList.length > 1;
    ["pageDelete", "pageMoveLeft", "pageMoveRight", "pageExportAll"].forEach(function(id) { const el = document.getElementById(id); if (el) el.hidden = !many; });
}

// ----- exportar todas (ZIP sem compressão, feito aqui mesmo) -----
const CRC_TABLE = (function() { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(bytes) { let c = 0xffffffff; for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function makeZip(files) {
    const enc = new TextEncoder(), chunks = [], central = [];
    let offset = 0;
    const now = new Date();
    const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    files.forEach(function(f) {
        const name = enc.encode(f.name), crc = crc32(f.data), size = f.data.length;
        const local = new DataView(new ArrayBuffer(30));
        local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true); local.setUint16(6, 0x0800, true); local.setUint16(8, 0, true);
        local.setUint16(10, dosTime, true); local.setUint16(12, dosDate, true); local.setUint32(14, crc, true); local.setUint32(18, size, true); local.setUint32(22, size, true);
        local.setUint16(26, name.length, true); local.setUint16(28, 0, true);
        chunks.push(new Uint8Array(local.buffer), name, f.data);
        const cen = new DataView(new ArrayBuffer(46));
        cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true); cen.setUint16(8, 0x0800, true); cen.setUint16(10, 0, true);
        cen.setUint16(12, dosTime, true); cen.setUint16(14, dosDate, true); cen.setUint32(16, crc, true); cen.setUint32(20, size, true); cen.setUint32(24, size, true);
        cen.setUint16(28, name.length, true); cen.setUint32(42, offset, true);
        central.push(new Uint8Array(cen.buffer), name);
        offset += 30 + name.length + size;
    });
    let centralSize = 0; central.forEach(function(c) { centralSize += c.length; });
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, centralSize, true); end.setUint32(16, offset, true);
    return new Blob(chunks.concat(central, [new Uint8Array(end.buffer)]), { type: "application/zip" });
}
function svgToPngBytes(svg, width, height, scale) {
    return new Promise(function(resolve, reject) {
        const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
        const img = new Image();
        img.onload = function() {
            const c = document.createElement("canvas"); c.width = width * scale; c.height = height * scale;
            const ctx = c.getContext("2d"); ctx.scale(scale, scale); ctx.drawImage(img, 0, 0);
            c.toBlob(function(blob) { URL.revokeObjectURL(url); if (!blob) { reject(new Error("PNG")); return; } blob.arrayBuffer().then(function(b) { resolve(new Uint8Array(b)); }); }, "image/png");
        };
        img.onerror = function() { URL.revokeObjectURL(url); reject(new Error("imagem")); };
        img.src = url;
    });
}
function safeFileName(text) { return String(text).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9 _-]/g, "").trim().replace(/\s+/g, "-").slice(0, 40) || "prancheta"; }

let exportingPages = false;
async function exportAllPages() {
    if (exportingPages || pagesList.length < 2) return;
    exportingPages = true;
    const original = activePageIndex;
    const files = [];
    try {
        flushHistory();
        const enc = new TextEncoder();
        for (let i = 0; i < pagesList.length; i++) {
            if (i !== activePageIndex && !activatePage(i)) throw new Error("não foi possível abrir a prancheta " + (i + 1));
            await new Promise(function(r) { setTimeout(r, 30); });
            const svg = await embedExternalImages(createSVG());
            const w = parseInt(canvas.dataset.artboardWidth || canvas.clientWidth), h = parseInt(canvas.dataset.artboardHeight || canvas.clientHeight);
            const base = String(i + 1).padStart(2, "0") + "-" + safeFileName(pagesList[i].name);
            files.push({ name: base + ".svg", data: enc.encode(svg) });
            files.push({ name: base + ".png", data: await svgToPngBytes(svg, w, h, 2) });
        }
        const blob = makeZip(files);
        const url = URL.createObjectURL(blob), a = document.createElement("a");
        a.href = url; a.download = "pranchetas.zip"; a.click();
        setTimeout(function() { URL.revokeObjectURL(url); }, 1500);
        showNotification(pagesList.length + " pranchetas exportadas (SVG + PNG) em pranchetas.zip");
    } catch (error) {
        showNotification("Não foi possível exportar as pranchetas: " + (error && error.message ? error.message : "erro"));
    } finally {
        if (activePageIndex !== original) activatePage(original);
        exportingPages = false;
        renderPagesBar();
    }
}

(function wirePagesUI() {
    const wire = function(id, fn) { const el = document.getElementById(id); if (el) el.addEventListener("click", fn); };
    wire("pageAdd", function() { addPage(false); });
    wire("pageDuplicate", function() { addPage(true); });
    wire("pageDelete", deleteActivePage);
    wire("pageMoveLeft", function() { moveActivePage(-1); });
    wire("pageMoveRight", function() { moveActivePage(1); });
    wire("pageExportAll", exportAllPages);
    wire("folderCreate", createFolderFromSelection);
    renderPagesBar();
})();

// ==========================================
// ETAPA 19 — EXPORTAÇÃO AVANÇADA (PNG/JPEG/SVG/PDF) E IMPORTAÇÃO DE SVG
// ==========================================
const EXPORT_MAX_SIDE = 16384;
const EXPORT_MAX_PIXELS = 100000000;
const EXPORT_PREFS_KEY = "studioDesignExport";

function loadExportPrefs() {
    const defaults = { format: "png", scope: "page", scale: "2", background: "keep", bgColor: "#ffffff", quality: "92", padding: "10" };
    try { return Object.assign(defaults, JSON.parse(localStorage.getItem(EXPORT_PREFS_KEY) || "{}")); } catch (e) { return defaults; }
}
function saveExportPrefs(prefs) { try { localStorage.setItem(EXPORT_PREFS_KEY, JSON.stringify(prefs)); } catch (e) { /* sem armazenamento */ } }

// Caixa que contém o elemento já girado (considera a rotação, não o traço/sombra).
function rotatedExtents(shape) {
    const w = shape.offsetWidth, h = shape.offsetHeight;
    const a = (parseFloat(shape.dataset.rotation || 0) || 0) * Math.PI / 180;
    const ex = Math.abs(w / 2 * Math.cos(a)) + Math.abs(h / 2 * Math.sin(a));
    const ey = Math.abs(w / 2 * Math.sin(a)) + Math.abs(h / 2 * Math.cos(a));
    const cx = parseFloat(shape.style.left) || 0, cy = parseFloat(shape.style.top) || 0;
    const stroke = (parseFloat(shape.dataset.strokeWidth) || 0) / 2;
    return { l: cx - ex - stroke, t: cy - ey - stroke, r: cx + ex + stroke, b: cy + ey + stroke };
}

// Gera o SVG da prancheta atual ou só dos elementos selecionados.
// opts: { scope: "page"|"selection", background: "keep"|"transparent"|"color", bgColor, padding }
function buildExportSVG(opts) {
    const o = Object.assign({ scope: "page", background: "keep", bgColor: "#ffffff", padding: 0 }, opts || {});
    const restore = [];
    const pageW = parseInt(canvas.dataset.artboardWidth || canvas.clientWidth);
    const pageH = parseInt(canvas.dataset.artboardHeight || canvas.clientHeight);
    const prevTransparent = transparentBackground.checked, prevBg = canvasBackground.value;
    let box = { l: 0, t: 0, r: pageW, b: pageH };
    try {
        if (o.scope === "selection") {
            const chosen = selectionInOrder();
            if (!chosen.length) throw new Error("Nenhum elemento selecionado.");
            const pad = Math.max(0, Number(o.padding) || 0);
            box = { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity };
            chosen.forEach(function(s) {
                const e = rotatedExtents(s);
                box.l = Math.min(box.l, e.l); box.t = Math.min(box.t, e.t); box.r = Math.max(box.r, e.r); box.b = Math.max(box.b, e.b);
            });
            box = { l: Math.floor(box.l - pad), t: Math.floor(box.t - pad), r: Math.ceil(box.r + pad), b: Math.ceil(box.b + pad) };
            getOrderedShapes().forEach(function(s) {
                if (chosen.indexOf(s) === -1 && s.dataset.hidden !== "true") { s.dataset.hidden = "true"; restore.push(s); }
            });
            restore.push("logo");
            logoPreview.dataset.exportPrevDisplay = logoPreview.style.display;
            logoPreview.style.display = "none";
        }
        if (o.scope === "selection" || o.background !== "keep") {
            transparentBackground.checked = true; // o fundo é desenhado abaixo, na área certa
        }
        let svg = createSVG();
        const w = box.r - box.l, h = box.b - box.t;
        if (o.scope === "selection") {
            svg = svg.replace(/width="\d+"\s+height="\d+"\s+viewBox="0 0 \d+ \d+"/, 'width="' + w + '" height="' + h + '" viewBox="' + box.l + " " + box.t + " " + w + " " + h + '"');
        }
        let bg = null;
        if (o.background === "color") bg = o.bgColor;
        else if (o.background === "keep" && o.scope === "selection") bg = prevTransparent ? null : prevBg;
        else if (o.background === "keep" && o.scope === "page") bg = null; // createSVG já cuidou do fundo
        if (bg) svg = svg.replace(/(<svg[^>]*>)/, '$1<rect x="' + box.l + '" y="' + box.t + '" width="' + w + '" height="' + h + '" fill="' + escapeXML(bg) + '"/>');
        return { svg: svg, width: w, height: h };
    } finally {
        restore.forEach(function(s) {
            if (s === "logo") { logoPreview.style.display = logoPreview.dataset.exportPrevDisplay || ""; delete logoPreview.dataset.exportPrevDisplay; }
            else delete s.dataset.hidden;
        });
        transparentBackground.checked = prevTransparent;
        canvasBackground.value = prevBg;
    }
}

// Reduz a escala se o resultado passar do limite seguro do navegador.
function safeExportScale(width, height, scale) {
    let s = Math.max(0.1, Number(scale) || 1);
    let limited = false;
    if (width * s > EXPORT_MAX_SIDE) { s = EXPORT_MAX_SIDE / width; limited = true; }
    if (height * s > EXPORT_MAX_SIDE) { s = EXPORT_MAX_SIDE / height; limited = true; }
    if (width * s * height * s > EXPORT_MAX_PIXELS) { s = Math.sqrt(EXPORT_MAX_PIXELS / (width * height)); limited = true; }
    return { scale: s, limited: limited, pxW: Math.max(1, Math.round(width * s)), pxH: Math.max(1, Math.round(height * s)) };
}

// SVG → PNG/JPEG. JPEG não tem transparência: o fundo vira `flatten` (branco por padrão).
function rasterizeSVG(svg, width, height, scale, format, quality, flatten) {
    return new Promise(function(resolve, reject) {
        const fit = safeExportScale(width, height, scale);
        const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
        const img = new Image();
        img.onload = function() {
            try {
                const c = document.createElement("canvas");
                c.width = fit.pxW; c.height = fit.pxH;
                const ctx = c.getContext("2d");
                if (format === "jpeg") { ctx.fillStyle = flatten || "#ffffff"; ctx.fillRect(0, 0, c.width, c.height); }
                ctx.scale(fit.pxW / width, fit.pxH / height);
                ctx.drawImage(img, 0, 0, width, height);
                c.toBlob(function(blob) {
                    URL.revokeObjectURL(url);
                    if (!blob) { reject(new Error("o navegador não conseguiu gerar a imagem (tamanho grande demais?)")); return; }
                    resolve({ blob: blob, pxW: fit.pxW, pxH: fit.pxH, limited: fit.limited });
                }, format === "jpeg" ? "image/jpeg" : "image/png", format === "jpeg" ? Math.min(1, Math.max(0.1, (Number(quality) || 92) / 100)) : undefined);
            } catch (error) { URL.revokeObjectURL(url); reject(error); }
        };
        img.onerror = function() { URL.revokeObjectURL(url); reject(new Error("não foi possível desenhar o SVG")); };
        img.src = url;
    });
}

// PDF simples (1 imagem por página). É PDF de IMAGEM: não mantém texto/vetores editáveis.
function makePdf(pages) {
    const enc = new TextEncoder();
    const chunks = [], offsets = [];
    let length = 0;
    const push = function(part) { const bytes = typeof part === "string" ? enc.encode(part) : part; chunks.push(bytes); length += bytes.length; };
    const object = function(id, head, stream) {
        offsets[id] = length;
        push(id + " 0 obj\n" + head);
        if (stream) { push("\nstream\n"); push(stream); push("\nendstream"); }
        push("\nendobj\n");
    };
    const n = pages.length;
    push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
    object(1, "<< /Type /Catalog /Pages 2 0 R >>");
    object(2, "<< /Type /Pages /Count " + n + " /Kids [" + pages.map(function(_, i) { return (3 + i * 3) + " 0 R"; }).join(" ") + "] >>");
    pages.forEach(function(p, i) {
        const pageId = 3 + i * 3, imgId = pageId + 1, contId = pageId + 2;
        const ptW = Math.round(p.width * 75) / 100, ptH = Math.round(p.height * 75) / 100; // px → pt (0,75)
        object(pageId, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + ptW + " " + ptH + "] /Resources << /XObject << /Im0 " + imgId + " 0 R >> >> /Contents " + contId + " 0 R >>");
        object(imgId, "<< /Type /XObject /Subtype /Image /Width " + p.pxW + " /Height " + p.pxH + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + p.jpeg.length + " >>", p.jpeg);
        const content = enc.encode("q " + ptW + " 0 0 " + ptH + " 0 0 cm /Im0 Do Q");
        object(contId, "<< /Length " + content.length + " >>", content);
    });
    const total = 3 + n * 3;
    const xrefAt = length;
    let xref = "xref\n0 " + total + "\n0000000000 65535 f \n";
    for (let id = 1; id < total; id++) xref += String(offsets[id]).padStart(10, "0") + " 00000 n \n";
    push(xref + "trailer\n<< /Size " + total + " /Root 1 0 R >>\nstartxref\n" + xrefAt + "\n%%EOF\n");
    return new Blob(chunks, { type: "application/pdf" });
}

function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = filename; a.click();
    setTimeout(function() { URL.revokeObjectURL(url); }, 1500);
}

// Produz o arquivo de UMA prancheta/seleção no formato pedido: { blob, ext, pxW, pxH, limited }.
async function produceExport(prefs) {
    const built = buildExportSVG({ scope: prefs.scope === "selection" ? "selection" : "page", background: prefs.background, bgColor: prefs.bgColor, padding: prefs.padding });
    const svg = await embedExternalImages(built.svg);
    if (prefs.format === "svg") return { blob: new Blob([svg], { type: "image/svg+xml;charset=utf-8" }), ext: "svg", pxW: built.width, pxH: built.height, limited: false, svg: svg, width: built.width, height: built.height };
    const flatten = prefs.background === "color" ? prefs.bgColor : "#ffffff";
    if (prefs.format === "pdf") {
        const r = await rasterizeSVG(svg, built.width, built.height, prefs.scale, "jpeg", 95, flatten);
        const jpeg = new Uint8Array(await r.blob.arrayBuffer());
        return { blob: makePdf([{ width: built.width, height: built.height, pxW: r.pxW, pxH: r.pxH, jpeg: jpeg }]), ext: "pdf", pxW: r.pxW, pxH: r.pxH, limited: r.limited, jpeg: jpeg, svg: svg, width: built.width, height: built.height };
    }
    const r = await rasterizeSVG(svg, built.width, built.height, prefs.scale, prefs.format === "jpeg" ? "jpeg" : "png", prefs.quality, flatten);
    return { blob: r.blob, ext: prefs.format === "jpeg" ? "jpg" : "png", pxW: r.pxW, pxH: r.pxH, limited: r.limited, svg: svg, width: built.width, height: built.height };
}

let exportingNow = false;
async function runExport(prefs) {
    if (exportingNow) return;
    exportingNow = true;
    try {
        flushHistory();
        const scaleName = prefs.format === "svg" ? "" : "@" + prefs.scale + "x";
        if (prefs.scope === "all" && pagesList.length > 1) {
            const original = activePageIndex;
            const files = [], pdfPages = [];
            try {
                const enc = new TextEncoder();
                for (let i = 0; i < pagesList.length; i++) {
                    if (i !== activePageIndex && !activatePage(i)) throw new Error("não foi possível abrir a prancheta " + (i + 1));
                    await new Promise(function(r) { setTimeout(r, 30); });
                    const out = await produceExport(Object.assign({}, prefs, { scope: "page" }));
                    const base = String(i + 1).padStart(2, "0") + "-" + safeFileName(pagesList[i].name);
                    if (prefs.format === "pdf") pdfPages.push({ width: out.width, height: out.height, pxW: out.pxW, pxH: out.pxH, jpeg: out.jpeg });
                    else files.push({ name: base + scaleName + "." + out.ext, data: prefs.format === "svg" ? enc.encode(out.svg) : new Uint8Array(await out.blob.arrayBuffer()) });
                }
            } finally {
                if (activePageIndex !== original) activatePage(original);
                renderPagesBar();
            }
            if (prefs.format === "pdf") { triggerDownload(makePdf(pdfPages), "studio-design.pdf"); showNotification("PDF com " + pdfPages.length + " páginas exportado (imagem)."); }
            else { triggerDownload(makeZip(files), "pranchetas-" + prefs.format + ".zip"); showNotification(files.length + " pranchetas exportadas em ZIP."); }
            return;
        }
        const out = await produceExport(prefs);
        const base = "studio-design" + (prefs.scope === "selection" ? "-selecao" : "") + scaleName;
        triggerDownload(out.blob, base + "." + out.ext);
        let msg = out.ext.toUpperCase() + " exportado" + (out.ext === "svg" ? "" : " (" + out.pxW + " × " + out.pxH + " px)") + "!";
        if (out.limited) msg += " A escala foi reduzida para caber no limite do navegador.";
        if (embedImagesFailed) msg = EMBED_WARNING;
        showNotification(msg, embedImagesFailed || out.limited ? 9000 : 4000);
    } catch (error) {
        showNotification("Não foi possível exportar: " + (error && error.message ? error.message : "erro"), 7000);
    } finally {
        exportingNow = false;
    }
}

function openExportDialog() {
    const prefs = loadExportPrefs();
    const hasSelection = selectionInOrder().length > 0;
    const hasPages = pagesList.length > 1;
    if (prefs.scope === "selection" && !hasSelection) prefs.scope = "page";
    if (prefs.scope === "all" && !hasPages) prefs.scope = "page";
    const pageW = parseInt(canvas.dataset.artboardWidth || canvas.clientWidth), pageH = parseInt(canvas.dataset.artboardHeight || canvas.clientHeight);

    const backdrop = document.createElement("div");
    backdrop.className = "studio-dialog-backdrop";
    backdrop.id = "exportDialog";
    backdrop.innerHTML =
        '<div class="studio-dialog export-dialog" role="dialog" aria-modal="true" aria-labelledby="exportDialogTitle">' +
        '<h2 id="exportDialogTitle">Exportar</h2>' +
        '<div class="export-grid">' +
        '<label>Formato<select id="expFormat"><option value="png">PNG (transparência)</option><option value="jpeg">JPEG</option><option value="svg">SVG (vetor)</option><option value="pdf">PDF (imagem)</option></select></label>' +
        '<label>O que exportar<select id="expScope"><option value="page">Prancheta inteira</option><option value="selection"' + (hasSelection ? "" : " disabled") + '>Só os selecionados</option><option value="all"' + (hasPages ? "" : " disabled") + '>Todas as pranchetas</option></select></label>' +
        '<label id="expScaleRow">Escala<select id="expScale"><option value="0.5">0,5×</option><option value="1">1×</option><option value="2">2×</option><option value="3">3×</option><option value="4">4×</option></select></label>' +
        '<label>Fundo<select id="expBg"><option value="keep">Como está na prancheta</option><option value="transparent">Transparente</option><option value="color">Cor sólida…</option></select></label>' +
        '<label id="expBgColorRow">Cor do fundo<input type="color" id="expBgColor"></label>' +
        '<label id="expQualityRow">Qualidade JPEG: <span id="expQualityVal"></span><input type="range" id="expQuality" min="50" max="100" step="1"></label>' +
        '<label id="expPaddingRow">Margem ao redor da seleção (px)<input type="number" id="expPadding" min="0" max="500" step="1"></label>' +
        '</div>' +
        '<p id="expInfo" class="export-info"></p>' +
        '<div class="studio-dialog-actions"><button type="button" class="studio-dialog-cancel" id="expCancel">Cancelar</button><button type="button" class="studio-dialog-confirm" id="expGo">Exportar</button></div>' +
        '</div>';
    document.body.appendChild(backdrop);
    const $ = function(id) { return backdrop.querySelector("#" + id); };
    $("expFormat").value = prefs.format; $("expScope").value = prefs.scope; $("expScale").value = prefs.scale; $("expBg").value = prefs.background;
    $("expBgColor").value = prefs.bgColor; $("expQuality").value = prefs.quality; $("expPadding").value = prefs.padding;

    const read = function() {
        return { format: $("expFormat").value, scope: $("expScope").value, scale: $("expScale").value, background: $("expBg").value, bgColor: $("expBgColor").value, quality: $("expQuality").value, padding: $("expPadding").value };
    };
    const refresh = function() {
        const p = read();
        $("expScaleRow").hidden = p.format === "svg";
        $("expQualityRow").hidden = p.format !== "jpeg";
        $("expQualityVal").textContent = p.quality + "%";
        $("expPaddingRow").hidden = p.scope !== "selection";
        $("expBgColorRow").hidden = p.background !== "color";
        let w = pageW, h = pageH;
        if (p.scope === "selection") {
            const chosen = selectionInOrder();
            if (chosen.length) {
                let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
                chosen.forEach(function(s) { const e = rotatedExtents(s); l = Math.min(l, e.l); t = Math.min(t, e.t); r = Math.max(r, e.r); b = Math.max(b, e.b); });
                const pad = Math.max(0, Number(p.padding) || 0);
                w = Math.ceil(r + pad) - Math.floor(l - pad); h = Math.ceil(b + pad) - Math.floor(t - pad);
            }
        }
        const notes = [];
        if (p.format === "svg") notes.push("Tamanho: " + w + " × " + h + " px (vetorial).");
        else {
            const fit = safeExportScale(w, h, p.scale);
            notes.push("Tamanho final: " + fit.pxW + " × " + fit.pxH + " px" + (fit.limited ? " (reduzido ao limite do navegador)." : "."));
        }
        if (p.format === "jpeg" || p.format === "pdf") notes.push("JPEG/PDF não têm transparência: fundo transparente vira " + (p.background === "color" ? "a cor escolhida." : "branco."));
        if (p.format === "pdf") notes.push("O PDF contém a imagem da arte (não mantém texto nem vetores editáveis).");
        if (p.scope === "all") notes.push(p.format === "pdf" ? "Um PDF com uma página por prancheta." : "Um ZIP com um arquivo por prancheta.");
        $("expInfo").textContent = notes.join(" ");
    };
    backdrop.addEventListener("input", refresh);
    backdrop.addEventListener("change", refresh);
    refresh();

    const close = function() { backdrop.remove(); document.removeEventListener("keydown", onKey, true); };
    const onKey = function(event) { if (event.key === "Escape") { event.stopPropagation(); close(); } };
    document.addEventListener("keydown", onKey, true);
    $("expCancel").addEventListener("click", close);
    backdrop.addEventListener("mousedown", function(event) { if (event.target === backdrop) close(); });
    $("expGo").addEventListener("click", function() {
        const p = read();
        saveExportPrefs(p);
        close();
        runExport(p);
    });
    $("expFormat").focus();
}

// ---------- Importar SVG ----------
const NAMED_TO_HEX_CANVAS = document.createElement("canvas").getContext("2d");
function cssColorToHex(value) {
    if (!value) return null;
    const v = String(value).trim();
    if (!v || v === "none" || v === "transparent") return null;
    NAMED_TO_HEX_CANVAS.fillStyle = "#000001";
    NAMED_TO_HEX_CANVAS.fillStyle = v;
    const out = NAMED_TO_HEX_CANVAS.fillStyle;
    if (out === "#000001" && !/^#000001$/i.test(v)) { // cor inválida: o valor não mudou
        return null;
    }
    if (out.charAt(0) === "#") return out;
    const m = out.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
    if (!m) return null;
    return "#" + [m[1], m[2], m[3]].map(function(n) { return Number(n).toString(16).padStart(2, "0"); }).join("");
}

function parseTransformList(text) {
    let m = [1, 0, 0, 1, 0, 0];
    const mul = function(a, b) { return [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]]; };
    const re = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g;
    let match;
    while ((match = re.exec(text || ""))) {
        const a = match[2].split(/[\s,]+/).filter(Boolean).map(Number);
        let t = null;
        switch (match[1]) {
            case "matrix": if (a.length === 6) t = a; break;
            case "translate": t = [1, 0, 0, 1, a[0] || 0, a[1] || 0]; break;
            case "scale": t = [a[0], 0, 0, a.length > 1 ? a[1] : a[0], 0, 0]; break;
            case "rotate": {
                const r = (a[0] || 0) * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
                t = [c, s, -s, c, 0, 0];
                if (a.length === 3) t = mul(mul([1, 0, 0, 1, a[1], a[2]], t), [1, 0, 0, 1, -a[1], -a[2]]);
                break;
            }
            case "skewX": t = [1, 0, Math.tan((a[0] || 0) * Math.PI / 180), 1, 0, 0]; break;
            case "skewY": t = [1, Math.tan((a[0] || 0) * Math.PI / 180), 0, 1, 0, 0]; break;
        }
        if (t && t.every(Number.isFinite)) m = mul(m, t);
    }
    return m;
}
function matMul(a, b) { return [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]]; }
function matPoint(m, x, y) { return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; }
function matVec(m, x, y) { return [m[0] * x + m[2] * y, m[1] * x + m[3] * y]; }

// Arco SVG → curvas de Bézier cúbicas (algoritmo padrão de conversão endpoint → centro).
function arcToCubics(x1, y1, rx, ry, phiDeg, large, sweep, x2, y2) {
    if (rx === 0 || ry === 0 || (x1 === x2 && y1 === y2)) return [[x1, y1, x2, y2, x2, y2]];
    rx = Math.abs(rx); ry = Math.abs(ry);
    const phi = phiDeg * Math.PI / 180, cp = Math.cos(phi), sp = Math.sin(phi);
    const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
    const x1p = cp * dx + sp * dy, y1p = -sp * dx + cp * dy;
    const lambda = x1p * x1p / (rx * rx) + y1p * y1p / (ry * ry);
    if (lambda > 1) { const k = Math.sqrt(lambda); rx *= k; ry *= k; }
    const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
    const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
    let coef = den === 0 ? 0 : Math.sqrt(Math.max(0, num / den));
    if (large === sweep) coef = -coef;
    const cxp = coef * rx * y1p / ry, cyp = -coef * ry * x1p / rx;
    const cx = cp * cxp - sp * cyp + (x1 + x2) / 2, cy = sp * cxp + cp * cyp + (y1 + y2) / 2;
    const ang = function(ux, uy, vx, vy) { const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy); return a; };
    let theta = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
    let delta = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
    if (!sweep && delta > 0) delta -= 2 * Math.PI;
    if (sweep && delta < 0) delta += 2 * Math.PI;
    const parts = Math.max(1, Math.ceil(Math.abs(delta) / (Math.PI / 2) - 1e-9));
    const step = delta / parts, t = 4 / 3 * Math.tan(step / 4);
    const out = [];
    for (let i = 0; i < parts; i++) {
        const a1 = theta + i * step, a2 = a1 + step;
        const p = function(a) { return [Math.cos(a), Math.sin(a)]; };
        const e1 = p(a1), e2 = p(a2);
        const pt = function(ex, ey) { return [cx + rx * ex * cp - ry * ey * sp, cy + rx * ex * sp + ry * ey * cp]; };
        const c1 = pt(e1[0] - t * e1[1], e1[1] + t * e1[0]);
        const c2 = pt(e2[0] + t * e2[1], e2[1] - t * e2[0]);
        const end = pt(e2[0], e2[1]);
        out.push([c1[0], c1[1], c2[0], c2[1], end[0], end[1]]);
    }
    return out;
}

// Lê o atributo "d" de um <path> e devolve subcaminhos { closed, nodes:[{x,y,i,o}] } (coordenadas absolutas).
function parseSvgPathData(d) {
    const tokens = String(d || "").match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g) || [];
    const subs = [];
    let cur = null, pos = 0, cx = 0, cy = 0, sx = 0, sy = 0, cmd = "", lastC2 = null, lastQ = null;
    const num = function() { const v = parseFloat(tokens[pos++]); if (!Number.isFinite(v)) throw new Error("caminho inválido"); return v; };
    const flag = function() { const t = tokens[pos++]; return t === "1" ? 1 : 0; };
    const start = function(x, y) { cur = { closed: false, nodes: [{ x: x, y: y, i: null, o: null }] }; subs.push(cur); sx = x; sy = y; };
    const cubic = function(x1, y1, x2, y2, x, y) {
        if (!cur) start(cx, cy);
        const last = cur.nodes[cur.nodes.length - 1];
        last.o = (x1 === last.x && y1 === last.y) ? null : [x1 - last.x, y1 - last.y];
        cur.nodes.push({ x: x, y: y, i: (x2 === x && y2 === y) ? null : [x2 - x, y2 - y], o: null });
        lastC2 = [x2, y2]; cx = x; cy = y;
    };
    const line = function(x, y) { if (!cur) start(cx, cy); cur.nodes.push({ x: x, y: y, i: null, o: null }); cx = x; cy = y; };
    while (pos < tokens.length) {
        if (/[a-zA-Z]/.test(tokens[pos])) cmd = tokens[pos++];
        else if (cmd === "") throw new Error("caminho inválido");
        const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase();
        const ox = rel ? cx : 0, oy = rel ? cy : 0;
        const prevC2 = lastC2, prevQ = lastQ;
        lastC2 = null; lastQ = null;
        if (C === "Z") { if (cur) { cur.closed = true; cx = sx; cy = sy; cur = null; } continue; }
        if (C === "M") {
            const x = ox + num(), y = oy + num(); start(x, y); cx = x; cy = y;
            cmd = rel ? "l" : "L"; // pares seguintes viram linhas
        } else if (C === "L") { line(ox + num(), oy + num()); }
        else if (C === "H") { line(rel ? cx + num() : num(), cy); }
        else if (C === "V") { line(cx, rel ? cy + num() : num()); }
        else if (C === "C") { const a = ox + num(), b = oy + num(), c = ox + num(), e = oy + num(), x = ox + num(), y = oy + num(); cubic(a, b, c, e, x, y); }
        else if (C === "S") {
            const c1 = prevC2 ? [2 * cx - prevC2[0], 2 * cy - prevC2[1]] : [cx, cy];
            const c = ox + num(), e = oy + num(), x = ox + num(), y = oy + num(); cubic(c1[0], c1[1], c, e, x, y);
        } else if (C === "Q" || C === "T") {
            let qx, qy;
            if (C === "Q") { qx = ox + num(); qy = oy + num(); }
            else { qx = prevQ ? 2 * cx - prevQ[0] : cx; qy = prevQ ? 2 * cy - prevQ[1] : cy; }
            const x = ox + num(), y = oy + num();
            cubic(cx + 2 / 3 * (qx - cx), cy + 2 / 3 * (qy - cy), x + 2 / 3 * (qx - x), y + 2 / 3 * (qy - y), x, y);
            lastQ = [qx, qy];
        } else if (C === "A") {
            const rx = num(), ry = num(), rot = num(), large = flag(), sweep = flag(), x = ox + num(), y = oy + num();
            const fromX = cx, fromY = cy;
            if (rx === 0 || ry === 0) line(x, y);
            else arcToCubics(fromX, fromY, rx, ry, rot, large, sweep, x, y).forEach(function(c) { cubic(c[0], c[1], c[2], c[3], c[4], c[5]); });
        } else throw new Error("comando de caminho não suportado: " + cmd);
    }
    // Fecha de verdade: se o último nó coincide com o primeiro, funde.
    subs.forEach(function(s) {
        if (s.closed && s.nodes.length > 1) {
            const a = s.nodes[0], b = s.nodes[s.nodes.length - 1];
            if (Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6) { if (b.i) a.i = b.i; s.nodes.pop(); }
        }
    });
    return subs.filter(function(s) { return s.nodes.length > 1 || (s.nodes.length === 1 && s.closed); });
}

function ellipseSubpath(cx, cy, rx, ry) {
    const k = 0.5522847498;
    return { closed: true, nodes: [
        { x: cx + rx, y: cy, i: [0, -ry * k], o: [0, ry * k] },
        { x: cx, y: cy + ry, i: [rx * k, 0], o: [-rx * k, 0] },
        { x: cx - rx, y: cy, i: [0, ry * k], o: [0, -ry * k] },
        { x: cx, y: cy - ry, i: [-rx * k, 0], o: [rx * k, 0] }
    ] };
}
function rectSubpath(x, y, w, h, rx, ry) {
    rx = Math.min(rx, w / 2); ry = Math.min(ry, h / 2);
    if (rx <= 0 || ry <= 0) return { closed: true, nodes: [{ x: x, y: y }, { x: x + w, y: y }, { x: x + w, y: y + h }, { x: x, y: y + h }].map(function(n) { return { x: n.x, y: n.y, i: null, o: null }; }) };
    return parseSvgPathData("M" + (x + rx) + " " + y + "H" + (x + w - rx) + "A" + rx + " " + ry + " 0 0 1 " + (x + w) + " " + (y + ry) + "V" + (y + h - ry) + "A" + rx + " " + ry + " 0 0 1 " + (x + w - rx) + " " + (y + h) + "H" + (x + rx) + "A" + rx + " " + ry + " 0 0 1 " + x + " " + (y + h - ry) + "V" + (y + ry) + "A" + rx + " " + ry + " 0 0 1 " + (x + rx) + " " + y + "Z")[0];
}

const SVG_STYLE_PROPS = ["fill", "stroke", "stroke-width", "opacity", "fill-opacity", "stroke-opacity", "display", "visibility", "font-family", "font-size", "font-weight", "font-style", "text-anchor", "stroke-linecap", "stroke-linejoin", "stroke-dasharray", "stroke-miterlimit", "letter-spacing", "fill-rule", "dominant-baseline"];
const SVG_INHERITED = ["fill", "stroke", "stroke-width", "fill-opacity", "stroke-opacity", "font-family", "font-size", "font-weight", "font-style", "text-anchor", "stroke-linecap", "stroke-linejoin", "stroke-dasharray", "stroke-miterlimit", "letter-spacing", "visibility", "fill-rule", "dominant-baseline"];

// Importa um texto SVG para a prancheta atual. Devolve { count, notes[] }.
function importSVGText(text, fileName) {
    const notes = [];
    const unsupported = {};
    const mark = function(what) { unsupported[what] = (unsupported[what] || 0) + 1; };
    const doc = new DOMParser().parseFromString(text, "image/svg+xml");
    const root = doc.documentElement;
    if (!root || root.nodeName.toLowerCase() !== "svg" || doc.querySelector("parsererror")) throw new Error("o arquivo não é um SVG válido.");

    // Folhas de estilo simples (.classe, #id, tag).
    const rules = [];
    doc.querySelectorAll("style").forEach(function(styleEl) {
        const css = (styleEl.textContent || "").replace(/\/\*[\s\S]*?\*\//g, "");
        css.replace(/([^{}@]+)\{([^{}]*)\}/g, function(all, selectors, body) {
            const props = {};
            body.split(";").forEach(function(decl) { const i = decl.indexOf(":"); if (i > 0) props[decl.slice(0, i).trim()] = decl.slice(i + 1).trim(); });
            selectors.split(",").forEach(function(sel) { if (sel.trim()) rules.push({ sel: sel.trim(), props: props }); });
            return all;
        });
    });
    const ownStyle = function(el) {
        const s = {};
        SVG_STYLE_PROPS.forEach(function(p) { if (el.hasAttribute(p)) s[p] = el.getAttribute(p); });
        rules.forEach(function(r) { try { if (el.matches(r.sel)) Object.assign(s, r.props); } catch (e) { /* seletor não suportado */ } });
        (el.getAttribute("style") || "").split(";").forEach(function(decl) { const i = decl.indexOf(":"); if (i > 0) s[decl.slice(0, i).trim()] = decl.slice(i + 1).trim(); });
        return s;
    };

    // Tamanho/origem do SVG → pixels da prancheta.
    const vb = (root.getAttribute("viewBox") || "").split(/[\s,]+/).map(Number);
    const attrLen = function(name) { const v = parseFloat(root.getAttribute(name)); return Number.isFinite(v) && !/%/.test(root.getAttribute(name)) ? v : null; };
    let vbx = 0, vby = 0, vbw = null, vbh = null;
    if (vb.length === 4 && vb.every(Number.isFinite) && vb[2] > 0 && vb[3] > 0) { vbx = vb[0]; vby = vb[1]; vbw = vb[2]; vbh = vb[3]; }
    const docW = attrLen("width") || vbw || 300, docH = attrLen("height") || vbh || 150;
    const natW = vbw || docW, natH = vbh || docH;
    const artW = parseInt(canvas.dataset.artboardWidth || canvas.clientWidth), artH = parseInt(canvas.dataset.artboardHeight || canvas.clientHeight);
    // Mantém o tamanho original; só reduz (com folga de 10%) se o desenho for maior que a prancheta.
    let fit = ((vbw ? docW : natW) > artW || (vbw ? docH : natH) > artH) ? Math.min((artW * 0.9) / (vbw ? docW : natW), (artH * 0.9) / (vbw ? docH : natH)) : 1;
    if (!Number.isFinite(fit) || fit <= 0) fit = 1;
    const sizeW = vbw ? docW : natW, sizeH = vbw ? docH : natH;
    const sx0 = vbw ? docW / vbw : 1, sy0 = vbw ? docH / vbh : 1; // viewBox → tamanho declarado
    const offX = (artW - sizeW * fit) / 2, offY = (artH - sizeH * fit) / 2;
    const base = matMul([fit, 0, 0, fit, offX, offY], matMul([sx0, 0, 0, sy0, 0, 0], [1, 0, 0, 1, -vbx, -vby]));

    const created = [];
    const groupId = newGroupId();
    const byId = {};
    doc.querySelectorAll("[id]").forEach(function(el) { byId[el.getAttribute("id")] = el; });
    const gradientFirstColor = function(ref) {
        const m = /url\(\s*['"]?#([^'")\s]+)/.exec(ref || "");
        let g = m && byId[m[1]], guard = 0;
        while (g && guard++ < 5) {
            const stop = g.querySelector("stop");
            if (stop) { const st = ownStyle(stop); return cssColorToHex(st["stop-color"] || stop.getAttribute("stop-color") || "#000000"); }
            const h = g.getAttribute("href") || g.getAttribute("xlink:href");
            g = h && byId[h.replace("#", "")];
        }
        return null;
    };
    const resolvePaint = function(value) {
        if (value == null) return null;
        if (/^\s*url\(/.test(value)) { mark("gradientes/padrões (usada a primeira cor)"); return gradientFirstColor(value); }
        return cssColorToHex(value);
    };

    const addPathShape = function(subs, st, m, name) {
        if (!subs.length) return;
        const pts = function(n) {
            const p = matPoint(m, n.x, n.y);
            const out = { x: p[0], y: p[1], i: null, o: null, smooth: false };
            if (n.i) out.i = matVec(m, n.i[0], n.i[1]);
            if (n.o) out.o = matVec(m, n.o[0], n.o[1]);
            return out;
        };
        const mapped = subs.map(function(s) { return { closed: s.closed, nodes: s.nodes.map(pts) }; });
        const det = Math.abs(m[0] * m[3] - m[1] * m[2]);
        const scale = Math.sqrt(det) || 1;
        const fillHex = st.fill === undefined ? "#000000" : resolvePaint(st.fill);
        const strokeHex = st.stroke === undefined ? null : resolvePaint(st.stroke);
        const strokeW = strokeHex ? Math.max(0, (parseFloat(st["stroke-width"]) || 1) * scale) : 0;
        const anyClosed = mapped.some(function(s) { return s.closed; });
        const hasFill = Boolean(fillHex) && (anyClosed || mapped.every(function(s) { return s.nodes.length > 2; }));
        if (!hasFill && !(strokeHex && strokeW > 0)) return;
        const pixelPath = { closed: mapped[0].closed, nodes: mapped[0].nodes };
        if (mapped.length > 1) pixelPath.sub = mapped.slice(1);
        const shape = createPathShapeFromPixels(pixelPath, {
            color: hasFill ? fillHex : (strokeHex || "#000000"),
            fillNone: !hasFill,
            strokeWidth: strokeW > 0 ? String(Math.round(strokeW * 100) / 100) : "",
            strokeColor: strokeHex || "",
            silent: true
        });
        const op = (parseFloat(st.opacity) || (st.opacity === "0" ? 0 : 1)) * (st["fill-opacity"] !== undefined && hasFill ? Number(st["fill-opacity"]) : 1);
        if (op < 1) setShapeOpacity(shape, op * 100);
        if (strokeW > 0) {
            if (st["stroke-linecap"] && /^(butt|round|square)$/.test(st["stroke-linecap"])) shape.dataset.strokeCap = st["stroke-linecap"];
            if (st["stroke-linejoin"] && /^(miter|round|bevel)$/.test(st["stroke-linejoin"])) shape.dataset.strokeJoin = st["stroke-linejoin"];
            if (st["stroke-dasharray"] && st["stroke-dasharray"] !== "none") shape.dataset.strokeDash = st["stroke-dasharray"].replace(/,/g, " ").replace(/\s+/g, " ").trim();
            renderPathShape(shape);
        }
        if (name) shape.dataset.name = String(name).slice(0, 40);
        created.push(shape);
    };

    const walk = function(el, parentStyle, parentM, depth) {
        if (depth > 40) return;
        const tag = el.localName;
        if (["defs", "style", "metadata", "title", "desc", "clipPath", "mask", "filter", "linearGradient", "radialGradient", "pattern", "marker", "symbol", "script", "foreignObject", "namedview"].indexOf(tag) !== -1) {
            if (tag === "foreignObject" || tag === "symbol") mark(tag);
            return;
        }
        if (el.namespaceURI && el.namespaceURI !== "http://www.w3.org/2000/svg") return;
        const own = ownStyle(el);
        const st = Object.assign({}, parentStyle);
        SVG_INHERITED.forEach(function(p) { if (own[p] !== undefined) st[p] = own[p]; });
        if (own.display === "none") return;
        const groupOpacity = own.opacity !== undefined ? Number(own.opacity) : 1;
        st.opacity = String((parentStyle._op !== undefined ? parentStyle._op : 1) * groupOpacity);
        st._op = Number(st.opacity);
        if (el.getAttribute("clip-path") || own["clip-path"]) mark("recortes (clip-path ignorado)");
        if (el.getAttribute("mask")) mark("máscaras (ignoradas)");
        if (el.getAttribute("filter")) mark("filtros (ignorados)");
        const m = el.hasAttribute("transform") ? matMul(parentM, parseTransformList(el.getAttribute("transform"))) : parentM;
        const name = el.getAttribute("id") || el.getAttribute("inkscape:label") || "";
        const num = function(n, d) { const v = parseFloat(el.getAttribute(n)); return Number.isFinite(v) ? v : (d || 0); };
        const stForShape = Object.assign({}, st, { opacity: String(st._op) });
        if (tag === "g" || tag === "svg" || tag === "a") {
            Array.from(el.children).forEach(function(child) { walk(child, st, m, depth + 1); });
        } else if (tag === "use") {
            const ref = (el.getAttribute("href") || el.getAttribute("xlink:href") || "").replace("#", "");
            const target = byId[ref];
            if (target && target !== el) walk(target, st, matMul(m, [1, 0, 0, 1, num("x"), num("y")]), depth + 1);
        } else if (tag === "path") {
            try { addPathShape(parseSvgPathData(el.getAttribute("d")), stForShape, m, name); } catch (e) { mark("caminhos inválidos"); }
        } else if (tag === "rect") {
            const w = num("width"), h = num("height");
            if (w > 0 && h > 0) {
                let rx = num("rx", -1), ry = num("ry", -1);
                if (rx < 0 && ry < 0) { rx = 0; ry = 0; } else if (rx < 0) rx = ry; else if (ry < 0) ry = rx;
                addPathShape([rectSubpath(num("x"), num("y"), w, h, rx, ry)], stForShape, m, name);
            }
        } else if (tag === "circle") {
            const r = num("r"); if (r > 0) addPathShape([ellipseSubpath(num("cx"), num("cy"), r, r)], stForShape, m, name);
        } else if (tag === "ellipse") {
            const rx = num("rx"), ry = num("ry"); if (rx > 0 && ry > 0) addPathShape([ellipseSubpath(num("cx"), num("cy"), rx, ry)], stForShape, m, name);
        } else if (tag === "line") {
            const s2 = Object.assign({}, stForShape, { fill: "none" });
            if (s2.stroke === undefined) s2.stroke = "#000000";
            addPathShape([{ closed: false, nodes: [{ x: num("x1"), y: num("y1") }, { x: num("x2"), y: num("y2") }].map(function(n) { return { x: n.x, y: n.y, i: null, o: null }; }) }], s2, m, name);
        } else if (tag === "polyline" || tag === "polygon") {
            const v = (el.getAttribute("points") || "").trim().split(/[\s,]+/).map(Number).filter(Number.isFinite);
            const nodes = [];
            for (let i = 0; i + 1 < v.length; i += 2) nodes.push({ x: v[i], y: v[i + 1], i: null, o: null });
            if (nodes.length > 1) addPathShape([{ closed: tag === "polygon", nodes: nodes }], stForShape, m, name);
        } else if (tag === "image") {
            const href = el.getAttribute("href") || el.getAttribute("xlink:href") || "";
            if (!/^data:image\/(png|jpeg|webp|gif);base64,/i.test(href)) { mark("imagens externas ou SVG embutido (ignoradas)"); return; }
            const w = num("width"), h = num("height");
            if (!(w > 0 && h > 0)) return;
            const c = matPoint(m, num("x") + w / 2, num("y") + h / 2);
            const sxm = Math.hypot(m[0], m[1]), sym = Math.hypot(m[2], m[3]);
            const rot = Math.atan2(m[1], m[0]) * 180 / Math.PI;
            const shape = createShape({ type: "image", src: href, color: "#ffffff", width: Math.max(1, w * sxm) + "px", height: Math.max(1, h * sym) + "px", left: c[0] + "px", top: c[1] + "px", rotation: String(Math.round(rot * 100) / 100), layer: getOrderedShapes().length + 2 + created.length });
            if (st._op < 1) setShapeOpacity(shape, st._op * 100);
            created.push(shape);
        } else if (tag === "text") {
            const lines = [];
            const direct = Array.from(el.children).filter(function(c) { return c.localName === "tspan"; });
            if (direct.length > 1 && direct.some(function(t) { return t.hasAttribute("x") || t.hasAttribute("dy") || t.hasAttribute("y"); })) direct.forEach(function(t) { lines.push((t.textContent || "").trim()); });
            else lines.push((el.textContent || "").replace(/\s+/g, " ").trim());
            const content = lines.filter(function(l) { return l.length; }).join("\n");
            if (!content) return;
            const fs0 = parseFloat(st["font-size"]) || 16;
            const scale = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1;
            const fontSize = Math.max(4, Math.round(fs0 * scale * 100) / 100);
            const fillHex = st.fill === undefined ? "#000000" : resolvePaint(st.fill);
            const p = matPoint(m, num("x"), num("y"));
            const rot = Math.atan2(m[1], m[0]) * 180 / Math.PI;
            const family = (st["font-family"] || "Arial").split(",")[0].replace(/["']/g, "").trim() || "Arial";
            const weight = /^\d+$/.test(st["font-weight"] || "") ? st["font-weight"] : (st["font-weight"] === "bold" ? "700" : "400");
            const anchor = st["text-anchor"] === "end" ? "right" : st["text-anchor"] === "start" || !st["text-anchor"] ? "left" : "center";
            const shape = createShape({ type: "text", text: content, color: fillHex || "#000000", width: "auto", height: "auto", left: p[0] + "px", top: p[1] + "px", rotation: "0", layer: getOrderedShapes().length + 2 + created.length, fontFamily: family, fontSize: String(fontSize), fontWeight: weight, italic: st["font-style"] === "italic", letterSpacing: String(parseFloat(st["letter-spacing"]) || 0), textAlign: anchor });
            // Posiciona pelo ponto-base do texto: o SVG usa a linha de base, o editor usa o centro da caixa.
            const bw = shape.offsetWidth, bh = shape.offsetHeight, nl = content.split("\n").length;
            const lh = bh / nl;
            const cxLocal = anchor === "left" ? bw / 2 : anchor === "right" ? -bw / 2 : 0;
            const centralBase = /^(central|middle)$/.test(st["dominant-baseline"] || "");
            const cyLocal = (centralBase ? 0 : -(lh * 0.5 - lh * 0.2)) + (nl - 1) * lh / 2; // baseline ≈ 80% da altura da 1ª linha
            const r = rot * Math.PI / 180;
            shape.style.left = (p[0] + cxLocal * Math.cos(r) - cyLocal * Math.sin(r)) + "px";
            shape.style.top = (p[1] + cxLocal * Math.sin(r) + cyLocal * Math.cos(r)) + "px";
            shape.dataset.rotation = String(Math.round(rot * 100) / 100);
            shape.style.setProperty("--rotation", shape.dataset.rotation + "deg");
            if (st._op < 1) setShapeOpacity(shape, st._op * 100);
            created.push(shape);
        } else {
            mark("elemento <" + tag + "> (ignorado)");
        }
    };
    walk(root, { _op: 1 }, base, 0);

    if (!created.length) throw new Error("não encontrei elementos importáveis nesse SVG." + (Object.keys(unsupported).length ? " (ignorados: " + Object.keys(unsupported).join(", ") + ")" : ""));
    if (created.length > 1) created.forEach(function(s) { s.dataset.group = groupId; });
    normalizeLayers();
    Object.keys(unsupported).forEach(function(k) { notes.push(k + (unsupported[k] > 1 ? " ×" + unsupported[k] : "")); });
    return { count: created.length, notes: notes, shapes: created, name: fileName };
}

(function wireExportImport() {
    const openBtn = document.getElementById("exportOpen");
    if (openBtn) openBtn.addEventListener("click", openExportDialog);
    const importBtn = document.getElementById("importSVG");
    const input = document.getElementById("svgInput");
    if (importBtn && input) {
        importBtn.addEventListener("click", function() { input.click(); });
        input.addEventListener("change", function() {
            const file = input.files[0];
            input.value = "";
            if (!file) return;
            if (file.size > 5 * 1024 * 1024) { showNotification("O SVG precisa ter no máximo 5 MB."); return; }
            const reader = new FileReader();
            reader.onload = function() { importSVGFromText(String(reader.result), file.name); };
            reader.onerror = function() { showNotification("Erro ao ler o arquivo."); };
            reader.readAsText(file);
        });
    }
})();

function importSVGFromText(text, fileName) {
    try {
        recordHistory(); // estado anterior à importação, para o Desfazer
        const result = importSVGText(text, fileName);
        recordHistory();
        setExtraSelection(result.shapes);
        showNotification(result.count + " elemento(s) importado(s) como formas editáveis." + (result.notes.length ? " Não suportado: " + result.notes.join("; ") + "." : ""), result.notes.length ? 9000 : 4000);
        return result;
    } catch (error) {
        showNotification("Não foi possível importar o SVG: " + (error && error.message ? error.message : "erro"), 7000);
        return null;
    }
}

// ==========================================
// ETAPA 20 — TRANSFORMAR (escala, rotação, inclinação, ponto de origem), LAÇO,
// MODO INICIANTE/AVANÇADO E BARRA CONTEXTUAL
// ==========================================

// ----- Transformar -----
// Aplica uma matriz [a,b,c,d,e,f] (em pixels da prancheta) a cada elemento.
// - Caminhos vetoriais (e retângulo/quadrado/círculo/hexágono quando a transformação deforma):
//   a geometria é recalculada, então rotação + escala desigual + inclinação ficam exatas.
// - Texto, imagem, estrela, seta e linha: movem/giram/escalam como caixa (não inclinam).
function bakePathWithMatrix(shape, M) {
    const pixel = pathToCanvasPixels(shape);
    const mapNode = function(n) {
        const p = matPoint(M, n.x, n.y);
        return { x: p[0], y: p[1], i: n.i ? matVec(M, n.i[0], n.i[1]) : null, o: n.o ? matVec(M, n.o[0], n.o[1]) : null, smooth: Boolean(n.smooth), sym: Boolean(n.sym) };
    };
    const mapped = { closed: pixel.closed, nodes: pixel.nodes.map(mapNode) };
    if (pixel.sub) mapped.sub = pixel.sub.map(function(s) { return { closed: s.closed, nodes: s.nodes.map(mapNode) }; });
    const b = pathBounds(mapped);
    const width = Math.max(b.w, 12), height = Math.max(b.h, 12);
    const cx = b.minX + b.w / 2, cy = b.minY + b.h / 2;
    const ox = cx - width / 2, oy = cy - height / 2;
    const norm = function(list) {
        return list.map(function(n) {
            const item = { x: (n.x - ox) / width, y: (n.y - oy) / height, i: n.i ? [n.i[0] / width, n.i[1] / height] : null, o: n.o ? [n.o[0] / width, n.o[1] / height] : null, smooth: Boolean(n.smooth) };
            if (n.sym) item.sym = true;
            return item;
        });
    };
    const out = { closed: mapped.closed, nodes: norm(mapped.nodes) };
    if (mapped.sub) out.sub = mapped.sub.map(function(s) { return { closed: s.closed, nodes: norm(s.nodes) }; });
    shape.dataset.path = JSON.stringify(out);
    shape.style.width = width + "px"; shape.style.height = height + "px";
    shape.style.left = cx + "px"; shape.style.top = cy + "px";
    shape.dataset.rotation = "0"; shape.style.setProperty("--rotation", "0deg");
    renderPathShape(shape);
}

function transformMatrix(p) {
    const rad = function(d) { return d * Math.PI / 180; };
    const S = [p.sx, 0, 0, p.sy, 0, 0];
    const K = [1, Math.tan(rad(p.skewY)), Math.tan(rad(p.skewX)), 1, 0, 0];
    const R = [Math.cos(rad(p.rotate)), Math.sin(rad(p.rotate)), -Math.sin(rad(p.rotate)), Math.cos(rad(p.rotate)), 0, 0];
    const L = matMul(R, matMul(K, S));
    return [L[0], L[1], L[2], L[3], p.px - (L[0] * p.px + L[2] * p.py), p.py - (L[1] * p.px + L[3] * p.py)];
}

function selectionExtents(shapes) {
    let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
    shapes.forEach(function(s) { const e = rotatedExtents(s); l = Math.min(l, e.l); t = Math.min(t, e.t); r = Math.max(r, e.r); b = Math.max(b, e.b); });
    return { l: l, t: t, r: r, b: b };
}

// params: { sx, sy (fatores), rotate, skewX, skewY (graus), origin: [0..2, 0..2] (coluna, linha) }
function transformSelection(params) {
    const targets = selectionInOrder().filter(function(s) { return !isLocked(s); });
    if (!targets.length) { showNotification("Selecione um elemento destravado."); return null; }
    const ext = selectionExtents(targets);
    const p = Object.assign({ sx: 1, sy: 1, rotate: 0, skewX: 0, skewY: 0, origin: [1, 1] }, params);
    p.px = ext.l + (ext.r - ext.l) * p.origin[0] / 2;
    p.py = ext.t + (ext.b - ext.t) * p.origin[1] / 2;
    if (!(p.sx > 0 && p.sy > 0)) { showNotification("A escala precisa ser maior que zero."); return null; }
    const identity = p.sx === 1 && p.sy === 1 && !p.rotate && !p.skewX && !p.skewY;
    if (identity) return null;
    const M = transformMatrix(p);
    const deforms = Boolean(p.skewX || p.skewY) || Math.abs(p.sx - p.sy) > 1e-9;
    const done = []; const skipped = { skew: 0, mask: 0 };
    targets.forEach(function(shape) {
        let type = shape.dataset.type;
        if (shape.dataset.mask || shape.dataset.maskSource) { skipped.mask++; return; }
        if (type !== "path" && deforms && ["rectangle", "square", "circle", "hexagon"].indexOf(type) !== -1) {
            const converted = convertShapeToPath(shape);
            if (converted) { shape = converted; type = "path"; }
        }
        if (type === "path") { bakePathWithMatrix(shape, M); done.push(shape); return; }
        if (p.skewX || p.skewY) { skipped.skew++; return; }
        const c = matPoint(M, parseFloat(shape.style.left) || 0, parseFloat(shape.style.top) || 0);
        shape.style.left = c[0] + "px"; shape.style.top = c[1] + "px";
        if (p.rotate) setShapeRotation(shape, (Number(shape.dataset.rotation) || 0) + p.rotate);
        if (p.sx !== 1 || p.sy !== 1) {
            if (type === "text") {
                shape.dataset.fontSize = String(Math.max(4, Math.round((Number(shape.dataset.fontSize) || 32) * (p.sx + p.sy) / 2 * 100) / 100));
                applyAllTextStyles(shape);
                if (typeof renderTextContent === "function" && shape.dataset.textMode) renderTextContent(shape);
            } else {
                shape.style.width = Math.max(4, shape.offsetWidth * p.sx) + "px";
                shape.style.height = Math.max(4, shape.offsetHeight * p.sy) + "px";
                syncGlyphSize(shape);
            }
        }
        done.push(shape);
    });
    if (!done.length) {
        showNotification(skipped.mask ? "Elementos com máscara não podem ser transformados; solte a máscara antes." : "Texto, imagem, estrela, seta e linha não podem ser inclinados (converta em caminho ou curvas antes).", 7000);
        return null;
    }
    setExtraSelection(done);
    updateSelectionBox();
    recordHistory();
    let msg = done.length + (done.length === 1 ? " elemento transformado." : " elementos transformados.");
    if (skipped.skew) msg += " " + skipped.skew + " (texto/imagem/estrela/seta/linha) não podem ser inclinados e foram mantidos.";
    if (skipped.mask) msg += " " + skipped.mask + " com máscara foram mantidos.";
    showNotification(msg, 6000);
    return { done: done, skipped: skipped };
}

function openTransformDialog() {
    const targets = selectionInOrder().filter(function(s) { return !isLocked(s); });
    if (!targets.length) { showNotification("Selecione um elemento destravado para transformar."); return; }
    const backdrop = document.createElement("div");
    backdrop.className = "studio-dialog-backdrop";
    backdrop.id = "transformDialog";
    const grid = [0, 1, 2].map(function(row) { return [0, 1, 2].map(function(col) { return '<input type="radio" name="tfOrigin" value="' + col + "," + row + '"' + (col === 1 && row === 1 ? " checked" : "") + ' aria-label="Ponto de origem ' + (row + 1) + "," + (col + 1) + '">'; }).join(""); }).join("");
    backdrop.innerHTML =
        '<div class="studio-dialog export-dialog" role="dialog" aria-modal="true" aria-labelledby="tfTitle">' +
        '<h2 id="tfTitle">Transformar</h2><p>Aplica ao conjunto selecionado, em torno do ponto de origem.</p>' +
        '<div class="export-grid">' +
        '<label>Escala horizontal (%)<input type="number" id="tfSx" value="100" min="1" max="1000" step="1"></label>' +
        '<label>Escala vertical (%)<input type="number" id="tfSy" value="100" min="1" max="1000" step="1"></label>' +
        '<label class="tf-check" style="grid-column:1/-1;flex-direction:row;align-items:center"><input type="checkbox" id="tfLock" checked> Manter proporção</label>' +
        '<label>Rotação (°)<input type="number" id="tfRot" value="0" min="-360" max="360" step="1"></label>' +
        '<label>Inclinação horizontal (°)<input type="number" id="tfSkx" value="0" min="-80" max="80" step="1"></label>' +
        '<label>Inclinação vertical (°)<input type="number" id="tfSky" value="0" min="-80" max="80" step="1"></label>' +
        '<label>Ponto de origem<span class="tf-origin" id="tfOrigin">' + grid + '</span></label>' +
        '</div><p id="tfNote" class="export-info"></p>' +
        '<div class="studio-dialog-actions"><button type="button" class="studio-dialog-cancel" id="tfCancel">Cancelar</button><button type="button" class="studio-dialog-confirm" id="tfApply">Aplicar</button></div></div>';
    document.body.appendChild(backdrop);
    const $ = function(id) { return backdrop.querySelector("#" + id); };
    $("tfSx").addEventListener("input", function() { if ($("tfLock").checked) $("tfSy").value = $("tfSx").value; });
    $("tfSy").addEventListener("input", function() { if ($("tfLock").checked) $("tfSx").value = $("tfSy").value; });
    const note = function() {
        const skew = Number($("tfSkx").value) || Number($("tfSky").value);
        const soft = targets.filter(function(s) { return ["path", "rectangle", "square", "circle", "hexagon"].indexOf(s.dataset.type) === -1; }).length;
        $("tfNote").textContent = skew && soft ? soft + " elemento(s) (texto, imagem, estrela, seta, linha) não podem ser inclinados e serão mantidos." : "";
    };
    backdrop.addEventListener("input", note);
    const close = function() { backdrop.remove(); document.removeEventListener("keydown", onKey, true); };
    const onKey = function(e) { if (e.key === "Escape") { e.stopPropagation(); close(); } if (e.key === "Enter" && e.target.tagName === "INPUT" && e.target.type === "number") { e.preventDefault(); $("tfApply").click(); } };
    document.addEventListener("keydown", onKey, true);
    $("tfCancel").addEventListener("click", close);
    backdrop.addEventListener("mousedown", function(e) { if (e.target === backdrop) close(); });
    $("tfApply").addEventListener("click", function() {
        const o = backdrop.querySelector('input[name="tfOrigin"]:checked').value.split(",").map(Number);
        const params = { sx: (Number($("tfSx").value) || 100) / 100, sy: (Number($("tfSy").value) || 100) / 100, rotate: Number($("tfRot").value) || 0, skewX: Math.max(-80, Math.min(80, Number($("tfSkx").value) || 0)), skewY: Math.max(-80, Math.min(80, Number($("tfSky").value) || 0)), origin: o };
        close();
        transformSelection(params);
    });
    $("tfSx").focus(); $("tfSx").select();
}

function rotateSelection90(clockwise) { transformSelection({ rotate: clockwise ? 90 : -90, origin: [1, 1] }); }

// ----- Laço (seleção à mão livre) -----
let lassoState = null;
function lassoActive() { return currentRailTool === "lasso"; }
function pointInLassoPolygon(x, y, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
        if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
    }
    return inside;
}
function lassoHits(poly) {
    return getOrderedShapes().filter(function(shape) {
        if (shape.dataset.hidden === "true") return false;
        const e = rotatedExtents(shape);
        const pts = [[(e.l + e.r) / 2, (e.t + e.b) / 2], [e.l, e.t], [e.r, e.t], [e.r, e.b], [e.l, e.b]];
        if (pts.some(function(q) { return pointInLassoPolygon(q[0], q[1], poly); })) return true;
        return poly.some(function(q) { return q[0] >= e.l && q[0] <= e.r && q[1] >= e.t && q[1] <= e.b; });
    });
}
canvasViewport.addEventListener("pointerdown", function(event) {
    if (!lassoActive() || event.button !== 0 || !canvas.contains(event.target) && event.target !== canvas) return;
    event.preventDefault(); event.stopPropagation();
    const rect = canvas.getBoundingClientRect(), scale = Number(zoomRange.value) / 100;
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "lasso-overlay");
    svg.setAttribute("width", canvas.clientWidth); svg.setAttribute("height", canvas.clientHeight);
    const line = document.createElementNS(SVG_NS, "polyline");
    line.setAttribute("fill", "rgba(233,163,59,0.12)"); line.setAttribute("stroke", "#E9A33B"); line.setAttribute("stroke-width", "1.5"); line.setAttribute("stroke-dasharray", "5 4");
    svg.appendChild(line); canvas.appendChild(svg);
    lassoState = { rect: rect, scale: scale, pts: [], svg: svg, line: line, add: event.shiftKey, base: event.shiftKey ? selectionInOrder() : [] };
    lassoState.pts.push([(event.clientX - rect.left) / scale, (event.clientY - rect.top) / scale]);
}, true);
document.addEventListener("pointermove", function(event) {
    if (!lassoState) return;
    const q = [(event.clientX - lassoState.rect.left) / lassoState.scale, (event.clientY - lassoState.rect.top) / lassoState.scale];
    const last = lassoState.pts[lassoState.pts.length - 1];
    if (Math.hypot(q[0] - last[0], q[1] - last[1]) < 2) return;
    lassoState.pts.push(q);
    lassoState.line.setAttribute("points", lassoState.pts.map(function(r) { return r[0] + "," + r[1]; }).join(" "));
});
function finishLasso(cancel) {
    if (!lassoState) return;
    const st = lassoState; lassoState = null;
    st.svg.remove();
    suppressCanvasClick = true; setTimeout(function() { suppressCanvasClick = false; }, 0);
    if (cancel || st.pts.length < 3) return;
    const hits = lassoHits(st.pts);
    const merged = st.base.concat(hits.filter(function(s) { return st.base.indexOf(s) === -1; }));
    setExtraSelection(merged);
    showNotification(merged.length ? merged.length + (merged.length === 1 ? " elemento selecionado." : " elementos selecionados.") : "O laço não pegou nenhum elemento.");
}
document.addEventListener("pointerup", function() { finishLasso(false); });
document.addEventListener("pointercancel", function() { finishLasso(true); });
document.addEventListener("keydown", function(event) {
    if (event.key === "Escape" && lassoState) { event.stopPropagation(); finishLasso(true); }
    else if (event.key.toLowerCase() === "l" && !event.ctrlKey && !event.metaKey && !event.altKey && !editorView.hidden && !document.querySelector(".studio-dialog") && !isTextEditing(event.target)) {
        const btn = document.querySelector('[data-editor-tool="lasso"]'); if (btn) btn.click();
    }
}, true);
(function wireLasso() {
    const btn = document.querySelector('[data-editor-tool="lasso"]');
    if (!btn) return;
    btn.addEventListener("click", function() {
        setActiveRailTool("lasso"); railShapesFlyout.hidden = true;
        canvas.style.cursor = "crosshair"; canvasViewport.style.cursor = "crosshair";
        showNotification("Laço: arraste ao redor dos elementos. Shift soma à seleção.");
    });
    railToolButtons.forEach(function(b) { if (b !== btn) b.addEventListener("click", function() { if (canvasViewport.style.cursor === "crosshair" && b.dataset.editorTool !== "pen" && b.dataset.editorTool !== "pencil") { canvasViewport.style.cursor = ""; canvas.style.cursor = ""; } }); });
})();

// ----- Modo Iniciante / Avançado -----
const UI_LEVEL_KEY = "studioDesignUiLevel";
const ADVANCED_CONTEXT = ["Duplicar com deslocamento...", "Soltar máscara de corte", "Criar pasta de camadas…", "Texto em caminho", "Texto dentro da forma", "Converter texto em curvas", "União", "Subtrair", "Interseção", "Exclusão da sobreposição", "Dividir formas", "Criar máscara de corte", "Recortar pela forma de cima", "Unir caminhos", "Converter em caminho editável", "Continuar caminho", "Editar nós"];
function uiLevel() { try { return localStorage.getItem(UI_LEVEL_KEY) === "simple" ? "simple" : "advanced"; } catch (e) { return "advanced"; } }
function applyUiLevel() {
    const simple = uiLevel() === "simple";
    document.body.classList.toggle("ui-simple", simple);
    const b = document.getElementById("uiLevel");
    if (b) { b.textContent = simple ? "Modo: Iniciante" : "Modo: Avançado"; b.setAttribute("aria-pressed", simple ? "true" : "false"); b.title = simple ? "Mostrando só o essencial. Clique para ver todas as opções." : "Mostrando todas as opções. Clique para simplificar."; }
}
function setUiLevel(level) { try { localStorage.setItem(UI_LEVEL_KEY, level); } catch (e) { /* sem armazenamento */ } applyUiLevel(); positionContextBar(); }
(function markAdvanced() {
    const blend = document.getElementById("shapeBlend");
    if (blend) { blend.setAttribute("data-advanced", ""); const l = document.querySelector('label[for="shapeBlend"]'); if (l) l.setAttribute("data-advanced", ""); }
    ["maskTools", "nodeTools", "pencilSmooth"].forEach(function(id) { const el = document.getElementById(id); if (el) { (id === "pencilSmooth" ? el.closest("label") || el : el).setAttribute("data-advanced", ""); } });
    const b = document.getElementById("uiLevel");
    if (b) b.addEventListener("click", function() { setUiLevel(uiLevel() === "simple" ? "advanced" : "simple"); });
    applyUiLevel();
})();

// ----- Menu de contexto ampliado -----
const baseContextEntries = contextEntries;
contextEntries = function() {
    const sel = selectionInOrder(), has = sel.length > 0;
    let list = baseContextEntries();
    const at = list.findIndex(function(e) { return e && e[0] === "Excluir"; });
    const extra = [
        ["Transformar…", "", has, openTransformDialog],
        ["Girar 90° horário", "", has, function() { rotateSelection90(true); }],
        ["Girar 90° anti-horário", "", has, function() { rotateSelection90(false); }],
        ["Centralizar na prancheta (horizontal)", "", has, function() { alignSelection("center"); }],
        ["Centralizar na prancheta (vertical)", "", has, function() { alignSelection("middle"); }],
        ["Exportar seleção…", "", has, function() { const p = loadExportPrefs(); p.scope = "selection"; saveExportPrefs(p); openExportDialog(); }],
        ["Selecionar tudo", "Ctrl+A", getOrderedShapes().length > 0, selectAllShapes],
        null
    ];
    list = at > 0 ? list.slice(0, at - 1).concat([null], extra, list.slice(at - 1)) : list.concat(extra);
    if (uiLevel() === "simple") list = list.filter(function(e) { return !e || ADVANCED_CONTEXT.indexOf(e[0]) === -1; });
    const clean = [];
    list.forEach(function(e) { if (e === null && (!clean.length || clean[clean.length - 1] === null)) return; clean.push(e); });
    while (clean.length && clean[clean.length - 1] === null) clean.pop();
    return clean;
};

// ----- Barra contextual (atalhos junto da seleção) -----
const contextBar = document.createElement("div");
contextBar.id = "contextBar";
contextBar.setAttribute("role", "toolbar");
contextBar.setAttribute("aria-label", "Ações rápidas do elemento selecionado");
contextBar.hidden = true;
[
    ['<svg class="sd-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>', "Duplicar (Ctrl+D)", function() { duplicateGroup(); }],
    ['<svg class="sd-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18"/><path d="M8 7 3 12l5 5V7z"/><path d="M16 7l5 5-5 5V7z"/></svg>', "Espelhar horizontalmente", function() { flipSelection("x"); }],
    ['<svg class="sd-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.5-5.8"/><path d="M20 4v5h-5"/></svg>', "Girar 90° horário", function() { rotateSelection90(true); }],
    ['<svg class="sd-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="1.5" stroke-dasharray="3 3"/><path d="M9 15l6-6M10 9h5v5"/></svg>', "Transformar… (escala, rotação, inclinação)", openTransformDialog],
    ['<svg class="sd-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4l6 6H6z"/><rect x="5" y="14" width="14" height="6" rx="1.5"/></svg>', "Trazer para a frente", function() { reorderSelection("front"); }],
    ['<svg class="sd-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>', "Travar / destravar", function() { toggleLockOfSelection(); }],
    ['<svg class="sd-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>', "Excluir (Del)", function() { deleteSelection(); }]
].forEach(function(def) {
    const b = document.createElement("button");
    b.type = "button"; b.innerHTML = def[0]; b.title = def[1]; b.setAttribute("aria-label", def[1]);
    b.addEventListener("pointerdown", function(e) { e.stopPropagation(); });
    b.addEventListener("click", function(e) { e.stopPropagation(); def[2](); });
    contextBar.appendChild(b);
});
document.body.appendChild(contextBar);
function positionContextBar() {
    const sel = selectionInOrder();
    if (editorView.hidden || !sel.length || selectionBox.hidden || vectorEdit || lassoState || (typeof cropState !== "undefined" && cropState)) { contextBar.hidden = true; return; }
    const r = selectionBox.getBoundingClientRect();
    if (!r.width && !r.height) { contextBar.hidden = true; return; }
    contextBar.hidden = false;
    const w = contextBar.offsetWidth, h = contextBar.offsetHeight;
    let top = r.top - h - 38;
    if (top < 70) top = r.bottom + 12;
    top = Math.max(60, Math.min(top, innerHeight - h - 8));
    const left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 8));
    contextBar.style.left = left + "px"; contextBar.style.top = top + "px";
}
const etapa20UpdateSelectionBox = updateSelectionBox;
updateSelectionBox = function() { etapa20UpdateSelectionBox.apply(this, arguments); positionContextBar(); };
canvasViewport.addEventListener("scroll", positionContextBar);
window.addEventListener("resize", positionContextBar);
(function wireTransformUI() {
    const b = document.getElementById("transformOpen");
    if (b) b.addEventListener("click", openTransformDialog);
})();

// ----- Etapa 21: ajustar a prancheta à área de trabalho -----
function fitZoom() {
    const aw = parseInt(canvas.dataset.artboardWidth || canvas.offsetWidth), ah = parseInt(canvas.dataset.artboardHeight || canvas.offsetHeight);
    const vw = canvasViewport.clientWidth, vh = canvasViewport.clientHeight;
    if (!aw || !ah || vw < 120 || vh < 120) return;
    const raw = Math.min(vw / aw, vh / ah) * 100 * 0.96;
    const step = Number(zoomRange.step) || 5;
    const value = Math.max(Number(zoomRange.min), Math.min(100, Math.floor(raw / step) * step));
    zoomRange.value = String(value);
    zoomRange.dispatchEvent(new Event("input", { bubbles: true }));
    canvasViewport.scrollLeft = 0; canvasViewport.scrollTop = 0;
}
document.getElementById("zoomFit").addEventListener("click", fitZoom);
const baseOpenStudioEditor = openStudioEditor;
openStudioEditor = function() { baseOpenStudioEditor.apply(this, arguments); requestAnimationFrame(function() { requestAnimationFrame(function() { let on = true; try { on = studioSettings.autoFit !== false; } catch (e) { on = true; } if (on) fitZoom(); }); }); };
document.addEventListener("keydown", function(event) {
    if (event.shiftKey && event.key === ")" || (event.shiftKey && event.code === "Digit0")) {
        if (editorView.hidden || document.querySelector(".studio-dialog") || isTextEditing(event.target)) return;
        event.preventDefault(); fitZoom();
    }
});

// O painel direito vira duas áreas: propriedades (rolam sozinhas) e camadas (fixas embaixo, recolhíveis).
(function splitPropertiesPanel() {
    const panel = document.querySelector(".properties");
    if (!panel) return;
    const separator = Array.from(panel.children).find(function(el) { return el.classList.contains("layer-separator"); });
    if (!separator) return;
    const scroll = document.createElement("div"); scroll.className = "props-scroll";
    const dock = document.createElement("section"); dock.className = "layers-dock";
    const children = Array.from(panel.children);
    const heading = children.find(function(el) { return el.tagName === "H3" && el.classList.contains("layer-heading") && el.textContent.indexOf("Camadas") !== -1; });
    const sepIndex = children.indexOf(separator);
    const top = children.slice(2, sepIndex); // depois do título e da descrição
    const bottom = children.slice(sepIndex + 1);
    top.forEach(function(el) { scroll.appendChild(el); });
    const toggle = document.createElement("button");
    toggle.type = "button"; toggle.className = "layers-dock-toggle"; toggle.setAttribute("aria-expanded", "true");
    toggle.innerHTML = '<span>Camadas do projeto</span><i aria-hidden="true">▾</i>';
    dock.appendChild(toggle);
    const body = document.createElement("div"); body.className = "layers-dock-body";
    bottom.forEach(function(el) { if (el !== heading) body.appendChild(el); });
    dock.appendChild(body);
    separator.remove();
    if (heading) heading.remove();
    panel.appendChild(scroll); panel.appendChild(dock);
    toggle.addEventListener("click", function() {
        const open = toggle.getAttribute("aria-expanded") !== "true";
        toggle.setAttribute("aria-expanded", String(open));
        dock.classList.toggle("collapsed", !open);
    });
})();

// Inicialização do armazenamento: abre o IndexedDB (migrando os dados antigos, se houver),
// restaura o último projeto aberto e só então define o "ponto limpo" do editor.
storageReadyPromise = (async function() {
    try {
        await Store.init();
    } catch (error) {
        console.error("Falha ao iniciar o armazenamento:", error);
        Store.notice = "Não foi possível iniciar o armazenamento dos projetos (" + (error && error.message ? error.message : "erro desconhecido") + ").";
    }
    Store.ready = true;

    await loadProject();
    markEditorClean();
    renderDashboardProjects("homeProjects", 10);
    renderDashboardProjects("allProjects");

    if (Store.notice) await studioAlert({ title: "Armazenamento dos projetos", message: Store.notice });
})();

// ===== ETAPA 22: identidade visual — ícones SVG próprios e transições fora do editor =====
(function studioVisualIdentity() {
    const P = {
        select: '<path d="M5 3l14 7-6 2-2 6z"/>',
        pencil: '<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>',
        lasso: '<path d="M12 4c5 0 9 2 9 5s-4 5-9 5-9-2-9-5 4-5 9-5z" stroke-dasharray="3 2.5"/><path d="M9 14c-1 3 0 5 2 6"/>',
        eraser: '<path d="M8 20h12"/><path d="M5 15l9-9a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3l-8 8H8z"/><path d="M9 11l5 5"/>',
        eyedropper: '<path d="M14 6l4 4"/><path d="M16 4a2 2 0 0 1 3 3l-2 2-3-3z"/><path d="M14 8l-9 9v3h3l9-9"/>',
        hand: '<path d="M8 12V6a1.5 1.5 0 0 1 3 0v5m0-6V4a1.5 1.5 0 0 1 3 0v7m0-5a1.5 1.5 0 0 1 3 0v8c0 4-2 6-5 6-3 0-4-1.5-6-4l-1.5-3a1.5 1.5 0 0 1 2.5-1.5L8 14"/>',
        text: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',
        pen: '<path d="M12 3l7 9-7 3-7-3z"/><path d="M12 15v6"/><circle cx="12" cy="10" r="1.2"/>',
        shapes: '<rect x="3.5" y="10" width="10" height="10" rx="2"/><circle cx="15.5" cy="8.5" r="5"/>',
        image: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M4 18l5-5 4 4 3-3 4 4"/>',
        library: '<path d="M12 3l2.4 5.6L20 9.3l-4.2 3.9 1.2 5.8L12 15.8 7 19l1.2-5.8L4 9.3l5.6-.7z"/>',
        zoomin: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5M11 8v6M8 11h6"/>',
        zoomout: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5M8 11h6"/>',
        home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
        models: '<rect x="3.5" y="4" width="7" height="7" rx="1.5"/><rect x="13.5" y="4" width="7" height="7" rx="1.5"/><rect x="3.5" y="14" width="7" height="6" rx="1.5"/><rect x="13.5" y="14" width="7" height="6" rx="1.5"/>',
        projects: '<path d="M3.5 7a2 2 0 0 1 2-2H10l2 2.5h6.5a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
        editor: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 17l.8 2.2L22 20l-2.2.8L19 23l-.8-2.2L16 20l2.2-.8z"/>',
        undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
        settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>',
        tools: '<path d="M14.5 5.5a4 4 0 0 0-5 5L4 16l4 4 5.5-5.5a4 4 0 0 0 5-5l-2.5 2.5-2.5-.5-.5-2.5z"/>',
        redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>'
    };
    function svg(name) {
        return '<svg class="sd-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + P[name] + '</svg>';
    }
    function setIcon(el, name) {
        if (!el || !P[name]) return;
        el.innerHTML = svg(name);
        el.classList.add("has-svg");
    }

    const toolMap = { select: "select", pencil: "pencil", lasso: "lasso", eraser: "eraser", eyedropper: "eyedropper", hand: "hand", text: "text", pen: "pen", image: "image", "zoom-in": "zoomin", "zoom-out": "zoomout" };
    document.querySelectorAll(".tool-rail-button").forEach(function(button) {
        const span = button.querySelector(":scope > span");
        let name = toolMap[button.dataset.editorTool];
        if (button.id === "railShapesButton") name = "shapes";
        if (button.id === "railLibraryButton") name = "library";
        setIcon(span, name);
        if (!button.hasAttribute("aria-label")) button.setAttribute("aria-label", (button.title || "").split(":")[0]);
    });
    document.querySelectorAll(".dashboard-nav").forEach(function(button) {
        let name = { home: "home", models: "models", projects: "projects", editor: "editor", settings: "settings" }[button.dataset.page];
        if (button.dataset.scroll) name = "tools";
        setIcon(button.querySelector(":scope > span"), name);
    });
    const home = document.getElementById("backHomeButton");
    if (home) { home.innerHTML = svg("home") + "<span>Início</span>"; home.classList.add("has-svg"); }
    const undo = document.getElementById("undoButton");
    if (undo) { undo.innerHTML = svg("undo"); undo.setAttribute("aria-label", "Desfazer"); }
    const redo = document.getElementById("redoButton");
    if (redo) { redo.innerHTML = svg("redo"); redo.setAttribute("aria-label", "Refazer"); }

    const catIcons = {
        post: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="12" cy="12" r="3.5"/><circle cx="17" cy="7" r=".6"/>',
        square: '<path d="M12 3l2 6 6 1-5 4 2 6-5-3.5L7 20l2-6-5-4 6-1z"/>',
        banner: '<rect x="2.5" y="7" width="19" height="10" rx="2"/><path d="M6 12h7"/>',
        story: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>'
    };
    document.querySelectorAll(".category-card[data-create-preset]").forEach(function(card) {
        const d = catIcons[card.dataset.createPreset], icon = card.querySelector(".category-icon");
        if (d && icon) icon.innerHTML = '<svg class="sd-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
    });

    // Transições entre páginas do painel (somente fora do editor; respeita prefers-reduced-motion via CSS).
    const baseShow = showDashboardPage;
    showDashboardPage = function(page) {
        baseShow.apply(this, arguments);
        const current = { home: homePage, projects: projectsPage, models: modelsPage }[page];
        if (!current) return;
        current.classList.remove("page-enter");
        void current.offsetWidth;
        current.classList.add("page-enter");
        current.querySelectorAll(".category-card, .inspiration-card, .project-card, .model-card, .template-card").forEach(function(card, i) {
            card.style.setProperty("--stagger", Math.min(i, 12) * 40 + "ms");
        });
    };
})();

// ===== ETAPA 23: navegação recolhível (celular/tablet) e item "Ferramentas e recursos" =====
(function studioNavigation() {
    const toggle = document.getElementById("navToggle");
    const sidebar = document.getElementById("dashboardSidebar");
    const backdrop = document.getElementById("navBackdrop");
    if (!toggle || !sidebar || !backdrop) return;
    const compact = window.matchMedia("(max-width: 1024px)");

    function setOpen(open) {
        open = Boolean(open) && compact.matches;
        sidebar.classList.toggle("open", open);
        backdrop.hidden = !open;
        document.body.classList.toggle("nav-open", open);
        toggle.setAttribute("aria-expanded", String(open));
        toggle.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
        if (open) {
            const first = sidebar.querySelector(".dashboard-nav");
            if (first) first.focus({ preventScroll: true });
        }
    }
    window.studioSetNav = setOpen;
    toggle.addEventListener("click", function() { setOpen(!sidebar.classList.contains("open")); });
    backdrop.addEventListener("click", function() { setOpen(false); toggle.focus(); });
    document.addEventListener("keydown", function(event) {
        if (event.key === "Escape" && sidebar.classList.contains("open")) { setOpen(false); toggle.focus(); }
    });
    compact.addEventListener("change", function() { setOpen(false); });
    sidebar.querySelectorAll(".dashboard-nav").forEach(function(button) {
        button.addEventListener("click", function() {
            setOpen(false);
            if (button.dataset.scroll) {
                requestAnimationFrame(function() {
                    const target = document.getElementById(button.dataset.scroll);
                    if (target) target.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
                    sidebar.querySelectorAll(".dashboard-nav").forEach(function(b) { b.classList.toggle("active", b === button); });
                });
            }
        });
    });
    // Qualquer navegação de página (links do cabeçalho, cartões) também fecha o menu.
    const prevShow = showDashboardPage;
    showDashboardPage = function() {
        setOpen(false);
        const result = prevShow.apply(this, arguments);
        sidebar.querySelectorAll(".dashboard-nav[data-scroll]").forEach(function(b) { b.classList.remove("active"); });
        return result;
    };
})();

// ===== ETAPA 24: página de Configurações =====
const STUDIO_VERSION = "Versão 24";
const SETTINGS_KEY = "studioDesignSettings";
const studioSettings = (function() {
    const defaults = { reduceMotion: false, largeUi: false, autoFit: true, warnExit: true };
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") || {}; } catch (e) { saved = {}; }
    return Object.assign(defaults, saved);
})();
function saveStudioSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(studioSettings)); } catch (e) { /* sem armazenamento */ } }

(function studioSettingsPage() {
    const page = document.getElementById("settingsPage");
    if (!page) return;
    const $ = function(id) { return document.getElementById(id); };
    function applyAppearance() {
        document.body.classList.toggle("reduce-motion", Boolean(studioSettings.reduceMotion));
        document.body.classList.toggle("large-ui", Boolean(studioSettings.largeUi));
    }
    applyAppearance();

    // Aparência
    $("setReduceMotion").checked = studioSettings.reduceMotion;
    $("setReduceMotion").addEventListener("change", function() { studioSettings.reduceMotion = this.checked; saveStudioSettings(); applyAppearance(); });
    $("setLargeUi").checked = studioSettings.largeUi;
    $("setLargeUi").addEventListener("change", function() { studioSettings.largeUi = this.checked; saveStudioSettings(); applyAppearance(); });

    // Editor (usa os mesmos controles e o mesmo armazenamento do editor)
    $("setUiLevel").value = uiLevel();
    $("setUiLevel").addEventListener("change", function() { setUiLevel(this.value); });
    $("setAutoFit").checked = studioSettings.autoFit;
    $("setAutoFit").addEventListener("change", function() { studioSettings.autoFit = this.checked; saveStudioSettings(); });
    $("setSnap").checked = snapToGridInput.checked;
    $("setSnap").addEventListener("change", function() { snapToGridInput.checked = this.checked; applyGridSettings(); });
    $("setGridSize").value = gridSizeInput.value;
    $("setGridSize").addEventListener("change", function() {
        const v = Math.max(4, Math.min(400, Math.round(Number(this.value)) || 20));
        this.value = String(v); gridSizeInput.value = String(v); applyGridSettings();
    });
    $("setShowShortcuts").addEventListener("click", showShortcutsHelp);
    // Mantém a página em sincronia quando o usuário muda no próprio editor.
    function syncFromEditor() {
        $("setUiLevel").value = uiLevel(); $("setSnap").checked = snapToGridInput.checked; $("setGridSize").value = gridSizeInput.value;
    }
    snapToGridInput.addEventListener("change", syncFromEditor);
    gridSizeInput.addEventListener("input", syncFromEditor);
    const uiBtn = $("uiLevel"); if (uiBtn) uiBtn.addEventListener("click", syncFromEditor);

    // Zoom automático ao abrir o editor (respeita a preferência)
    // Comportamento
    $("setWarnExit").checked = studioSettings.warnExit;
    $("setWarnExit").addEventListener("change", function() { studioSettings.warnExit = this.checked; saveStudioSettings(); });
    window.addEventListener("beforeunload", function(event) {
        if (!studioSettings.warnExit || editorView.hidden) return;
        let dirty = false;
        try { dirty = hasUnsavedChanges(); } catch (e) { dirty = false; }
        if (dirty) { event.preventDefault(); event.returnValue = ""; }
    });

    // Privacidade e dados
    function formatBytes(n) { return n < 1024 ? n + " B" : n < 1048576 ? (n / 1024).toFixed(1) + " KB" : (n / 1048576).toFixed(1) + " MB"; }
    async function updateStorageInfo() {
        const el = $("settingsStorageInfo");
        let local = 0, count = 0;
        try {
            for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf("studioDesign") === 0) local += k.length + (localStorage.getItem(k) || "").length; }
            count = getSavedProjects().length; // os projetos ficam no IndexedDB
        } catch (e) { /* ignora */ }
        let extra = "";
        try { if (navigator.storage && navigator.storage.estimate) { const est = await navigator.storage.estimate(); if (est.usage) extra = " · espaço usado pelo navegador para este site: " + formatBytes(est.usage); } } catch (e) { /* sem estimativa */ }
        el.textContent = count + " projeto(s) salvos · preferências e índices: " + formatBytes(local * 2) + extra;
    }
    window.refreshSettingsStorageInfo = updateStorageInfo;

    $("setClearData").addEventListener("click", async function() {
        const sure = await studioConfirm({
            title: "Apagar todos os dados locais?",
            message: "Todos os projetos, imagens, paletas e preferências deste navegador serão removidos permanentemente. Exporte o que quiser guardar antes. Esta ação não pode ser desfeita.",
            confirmText: "Apagar tudo", danger: true
        });
        if (!sure) return;
        try {
            const keys = [];
            for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf("studioDesign") === 0) keys.push(k); }
            keys.forEach(function(k) { localStorage.removeItem(k); });
        } catch (e) { /* segue para o banco */ }
        studioSettings.warnExit = false;
        if (window.StudioSafety) await window.StudioSafety.destroy();
        if (window.StudioFonts) await window.StudioFonts.destroy();
        await new Promise(function(resolve) {
            try {
                const req = indexedDB.deleteDatabase(IDB_NAME);
                req.onsuccess = req.onerror = req.onblocked = function() { resolve(); };
                setTimeout(resolve, 1500);
            } catch (e) { resolve(); }
        });
        window.location.reload();
    });

    $("settingsVersion").textContent = STUDIO_VERSION;

    // Navegação para a página
    const prev = showDashboardPage;
    showDashboardPage = function(name) {
        const result = prev.apply(this, arguments);
        page.hidden = name !== "settings";
        if (name === "settings") {
            homePage.hidden = true; projectsPage.hidden = true; if (modelsPage) modelsPage.hidden = true;
            document.querySelectorAll(".dashboard-nav").forEach(function(b) { b.classList.toggle("active", b.dataset.page === "settings"); });
            syncFromEditor(); updateStorageInfo();
            page.classList.remove("page-enter"); void page.offsetWidth; page.classList.add("page-enter");
        }
        return result;
    };
})();

// ===== ETAPA 25: zoom inteligente do editor + ícones dos botões principais =====
(function studioEditorPolish() {
    let zoomAuto = true;      // true enquanto o usuário não mexeu no zoom manualmente
    let fitting = false;
    const baseFit = fitZoom;
    fitZoom = function() { fitting = true; try { baseFit.apply(this, arguments); } finally { fitting = false; } zoomAuto = true; };
    document.getElementById("zoomFit").removeEventListener("click", baseFit);
    document.getElementById("zoomFit").addEventListener("click", function() { fitZoom(); });
    zoomRange.addEventListener("input", function() { if (!fitting) zoomAuto = false; });

    // Ao abrir o editor, a preferência "Ajustar o zoom ao abrir" decide se o ajuste automático fica ativo.
    const baseOpen = openStudioEditor;
    openStudioEditor = function() {
        let on = true; try { on = studioSettings.autoFit !== false; } catch (e) { on = true; }
        zoomAuto = on;
        return baseOpen.apply(this, arguments);
    };

    let pending = 0;
    function refit() {
        if (!zoomAuto || editorView.hidden) return;
        cancelAnimationFrame(pending);
        pending = requestAnimationFrame(function() { if (zoomAuto && !editorView.hidden) fitZoom(); });
    }
    // Troca de formato, modelo, prancheta ou projeto: o tamanho da prancheta mudou.
    new MutationObserver(refit).observe(canvas, { attributes: true, attributeFilter: ["data-artboard-width", "data-artboard-height"] });
    // Redimensionar a janela mantém a prancheta inteira à vista (apenas no modo automático).
    let lastW = 0, lastH = 0;
    new ResizeObserver(function() {
        const w = canvasViewport.clientWidth, h = canvasViewport.clientHeight;
        if (Math.abs(w - lastW) < 3 && Math.abs(h - lastH) < 3) return;
        lastW = w; lastH = h; refit();
    }).observe(canvasViewport);

    // Ícones SVG nos botões principais (o texto continua; só ganha o ícone).
    const ICON = {
        save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
        download: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
        upload: '<path d="M12 16V5M7 9l5-5 5 5M5 20h14"/>',
        plus: '<path d="M12 5v14M5 12h14"/>',
        copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
        fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'
    };
    function decorate(el, name) {
        if (!el || el.querySelector(".sd-icon")) return;
        el.insertAdjacentHTML("afterbegin", '<svg class="sd-icon btn-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON[name] + '</svg>');
        el.classList.add("with-icon");
    }
    decorate(document.getElementById("saveProject"), "save");
    decorate(document.getElementById("exportPNG"), "download");
    decorate(document.getElementById("exportSVG"), "download");
    decorate(document.getElementById("exportOpen"), "download");
    decorate(document.getElementById("importSVG"), "upload");
    decorate(document.getElementById("zoomFit"), "fit");
    ["pageAdd","pageDuplicate"].forEach(function(id){ const b=document.getElementById(id); if(b) b.setAttribute("aria-label", b.title || b.id); });
    const add = document.getElementById("pageAdd");
    if (add) { add.textContent = "Nova"; decorate(add, "plus"); }
    const dup = document.getElementById("pageDuplicate");
    if (dup) { dup.textContent = "Duplicar"; decorate(dup, "copy"); }
})();

// ===== ETAPA 25B: nova página inicial, busca global, destaques e navegação inferior =====
(function studioHomeRedesign() {
    const sidebar = document.getElementById("dashboardSidebar");
    const bottomNav = document.getElementById("bottomNav");
    const searchBox = document.getElementById("globalSearchBox");
    const input = document.getElementById("globalSearch");
    const results = document.getElementById("searchResults");
    const searchToggle = document.getElementById("searchToggle");
    if (!sidebar || !bottomNav || !input) return;

    // --- seleção correta do menu: exatamente um item ativo ---
    let currentPage = "home";
    let scrollItem = null;
    function syncActive() {
        sidebar.querySelectorAll(".dashboard-nav").forEach(function(b) {
            const isScroll = b.hasAttribute("data-scroll");
            b.classList.toggle("active", isScroll ? (scrollItem === b && currentPage === "home") : (b.dataset.page === currentPage && !(currentPage === "home" && scrollItem)));
            if (b.classList.contains("active")) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
        });
        bottomNav.querySelectorAll(".bottom-nav-item").forEach(function(b) {
            const on = b.dataset.bottom === currentPage;
            b.classList.toggle("active", on);
            if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
        });
    }
    sidebar.querySelectorAll(".dashboard-nav[data-scroll]").forEach(function(b) {
        b.addEventListener("click", function() { scrollItem = b; setTimeout(syncActive, 0); });
    });
    const prevShow = showDashboardPage;
    showDashboardPage = function(page) {
        scrollItem = null; // qualquer navegação normal limpa o item "Ferramentas e recursos"
        const r = prevShow.apply(this, arguments);
        currentPage = page || "home";
        syncActive();
        closeSearch();
        return r;
    };
    // O clique em "Ferramentas e recursos" chama showDashboardPage primeiro e só depois marca o item.
    syncActive();

    // --- barra inferior (celular) ---
    bottomNav.addEventListener("click", function(event) {
        const b = event.target.closest(".bottom-nav-item"); if (!b) return;
        const kind = b.dataset.bottom;
        if (kind === "create") { createNewStudioProject(); return; }
        showDashboardPage(kind);
    });

    // --- ações do topo ---
    document.getElementById("topCreateButton").addEventListener("click", createNewStudioProject);
    function openSearchRow() { searchBox.classList.add("open"); searchToggle.setAttribute("aria-expanded", "true"); input.focus(); }
    searchToggle.addEventListener("click", function() {
        if (searchBox.classList.contains("open")) { closeSearch(true); } else openSearchRow();
    });
    document.getElementById("homeSearchButton").addEventListener("click", openSearchRow);
    document.addEventListener("keydown", function(event) {
        if (event.key === "/" && !dashboardView.hidden && !document.querySelector(".studio-dialog") && !/^(INPUT|TEXTAREA|SELECT)$/.test((event.target.tagName || ""))) {
            event.preventDefault(); openSearchRow();
        }
    });

    // --- busca global ---
    const norm = function(t) { return String(t || "").toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[\u0300-\u036f]/g, ""); };
    let items = [], active = -1;
    function closeSearch(clear) {
        results.hidden = true; results.innerHTML = ""; items = []; active = -1;
        input.setAttribute("aria-expanded", "false");
        if (clear) { input.value = ""; }
        if (clear || window.matchMedia("(max-width: 760px)").matches) { searchBox.classList.remove("open"); searchToggle.setAttribute("aria-expanded", "false"); }
    }
    function setActive(i) {
        active = i;
        results.querySelectorAll(".sr-item").forEach(function(el, idx) { el.classList.toggle("active", idx === i); el.setAttribute("aria-selected", idx === i ? "true" : "false"); });
    }
    function build(term) {
        const t = norm(term.trim());
        items = [];
        if (!t) return;
        let projects = [];
        try { projects = getSavedProjects().filter(function(p) { return norm(p.name).indexOf(t) !== -1; }).slice(0, 4); } catch (e) { projects = []; }
        projects.forEach(function(p) { items.push({ kind: "Projeto", title: p.name, sub: p.updatedAt || "Projeto salvo", thumb: p.thumb, run: function() {
            showDashboardPage("projects"); const s = document.getElementById("projectsSearch"); if (s) { s.value = p.name; s.dispatchEvent(new Event("input", { bubbles: true })); }
        } }); });
        LIBRARY_TEMPLATES.filter(function(m) { return norm(m.title + " " + m.label + " " + m.search + " " + m.category).indexOf(t) !== -1; }).slice(0, 6).forEach(function(m) {
            items.push({ kind: "Modelo", title: m.title, sub: m.label, svg: libraryPreviewSVG(m), run: function() { closeSearch(true); useLibraryTemplate(m.id); } });
        });
        items.push({ kind: "Buscar", title: "Buscar “" + term.trim() + "” em Modelos", sub: "Abrir a galeria completa", run: function() {
            showDashboardPage("models"); const s = document.getElementById("modelsSearch"); if (s) { s.value = term.trim(); s.dispatchEvent(new Event("input", { bubbles: true })); }
        } });
    }
    function render() {
        results.innerHTML = "";
        items.forEach(function(it, idx) {
            const row = document.createElement("div");
            row.className = "sr-item"; row.setAttribute("role", "option"); row.id = "sr" + idx;
            const th = document.createElement("span"); th.className = "sr-thumb";
            if (it.thumb) { const im = document.createElement("img"); im.src = it.thumb; im.alt = ""; th.appendChild(im); }
            else if (it.svg) { th.innerHTML = it.svg; const sv = th.querySelector("svg"); if (sv) { sv.setAttribute("preserveAspectRatio", "xMidYMid meet"); sv.removeAttribute("width"); sv.removeAttribute("height"); } }
            else th.textContent = "⌕";
            const tx = document.createElement("span"); tx.className = "sr-text";
            const st = document.createElement("strong"); st.textContent = it.title;
            const sm = document.createElement("small"); sm.textContent = it.kind + " · " + it.sub;
            tx.append(st, sm); row.append(th, tx);
            row.addEventListener("mousedown", function(e) { e.preventDefault(); });
            row.addEventListener("click", function() { it.run(); closeSearchAfter(); });
            results.appendChild(row);
        });
        results.hidden = !items.length;
        input.setAttribute("aria-expanded", String(items.length > 0));
        setActive(items.length ? 0 : -1);
    }
    function closeSearchAfter() { results.hidden = true; input.setAttribute("aria-expanded", "false"); if (window.matchMedia("(max-width: 760px)").matches) searchBox.classList.remove("open"); }
    input.addEventListener("input", function() { build(input.value); render(); });
    input.addEventListener("focus", function() { if (input.value.trim()) { build(input.value); render(); } });
    input.addEventListener("keydown", function(event) {
        if (event.key === "ArrowDown" && items.length) { event.preventDefault(); setActive((active + 1) % items.length); }
        else if (event.key === "ArrowUp" && items.length) { event.preventDefault(); setActive((active - 1 + items.length) % items.length); }
        else if (event.key === "Enter" && items[active]) { event.preventDefault(); items[active].run(); closeSearchAfter(); }
        else if (event.key === "Escape") { closeSearch(true); input.blur(); }
    });
    document.addEventListener("click", function(event) {
        if (!searchBox.contains(event.target) && event.target !== searchToggle && !searchToggle.contains(event.target) && event.target.id !== "homeSearchButton" && !event.target.closest("#homeSearchButton")) closeSearchAfter();
    });

    // --- modelos em destaque (uma amostra variada da biblioteca; todos abrem no editor) ---
    function renderFeatured() {
        const row = document.getElementById("homeFeatured"); if (!row) return;
        const picked = [], seen = new Set();
        LIBRARY_TEMPLATES.forEach(function(m) { if (!seen.has(m.category) && picked.length < 8) { seen.add(m.category); picked.push(m); } });
        LIBRARY_TEMPLATES.forEach(function(m) { if (picked.length < 8 && picked.indexOf(m) === -1) picked.push(m); });
        row.innerHTML = "";
        picked.forEach(function(m) {
            const card = document.createElement("button");
            card.type = "button"; card.className = "featured-card";
            card.setAttribute("aria-label", "Usar modelo " + m.title);
            const art = document.createElement("span"); art.className = "featured-art"; art.innerHTML = libraryPreviewSVG(m);
            const sv = art.querySelector("svg"); if (sv) { sv.setAttribute("preserveAspectRatio", "xMidYMid meet"); sv.removeAttribute("width"); sv.removeAttribute("height"); }
            const t = document.createElement("strong"); t.textContent = m.title;
            const l = document.createElement("small"); l.textContent = m.label;
            card.append(art, t, l);
            card.addEventListener("click", function() { useLibraryTemplate(m.id); });
            row.appendChild(card);
        });
    }
    renderFeatured();
    window.studioRenderFeatured = renderFeatured;

    // --- contador de projetos na sidebar ---
    function updateCount() {
        const el = document.getElementById("navProjectCount"); if (!el) return;
        let n = 0; try { n = getSavedProjects().length; } catch (e) { n = 0; }
        el.textContent = String(n); el.hidden = n === 0;
    }
    const prevRender = renderDashboardProjects;
    renderDashboardProjects = async function() { const r = await prevRender.apply(this, arguments); updateCount(); return r; };
    updateCount();
})();

// ===== ETAPA 25C: reformulação do editor desktop (barra de menus, barra de status, painéis) =====
(function studioEditorShell() {
    const editorMain = document.querySelector("main.editor");
    const topbar = document.querySelector(".app-editor-topbar");
    const docPanel = document.querySelector(".document-panel");
    const rightPanel = document.querySelector("aside.properties");
    const workspace = document.querySelector(".workspace");
    if (!editorMain || !topbar || !docPanel || !rightPanel || !workspace) return;
    const $ = function(id) { return document.getElementById(id); };
    const click = function(id) { const el = $(id); if (el && !el.disabled) el.click(); };

    // 1) "Documento" deixa de ser uma coluna fixa e vira uma seção recolhível no painel direito.
    const scroller = rightPanel.querySelector(".props-scroll") || rightPanel;
    const details = document.createElement("details");
    details.className = "doc-section";
    let open = true; try { open = localStorage.getItem("studioDesignDocOpen") !== "0"; } catch (e) { open = true; }
    details.open = open;
    const summary = document.createElement("summary");
    summary.textContent = "Documento";
    details.appendChild(summary);
    const body = document.createElement("div");
    body.className = "doc-section-body";
    Array.from(docPanel.children).forEach(function(child) {
        if (child.matches("h2, p.description")) return; // título e subtítulo viram o <summary>
        body.appendChild(child);
    });
    details.appendChild(body);
    scroller.appendChild(details);
    details.addEventListener("toggle", function() { try { localStorage.setItem("studioDesignDocOpen", details.open ? "1" : "0"); } catch (e) { /* ok */ } });
    docPanel.hidden = true;
    docPanel.setAttribute("aria-hidden", "true");

    // 2) Exportar/Importar sobem para a barra superior (mesmos botões, mesmos ids).
    const actions = topbar.querySelector(".top-actions");
    const fileGroup = document.createElement("div");
    fileGroup.className = "top-group";
    ["importSVG", "exportPNG", "exportSVG", "exportOpen"].forEach(function(id) { const b = $(id); if (b) fileGroup.appendChild(b); });
    const input = $("svgInput"); if (input) fileGroup.appendChild(input);
    [["importSVG","Importar SVG"],["exportPNG","Exportar PNG"],["exportSVG","Exportar SVG"],["exportOpen","Exportar… (PNG, JPEG, SVG, PDF)"]].forEach(function(x){ const b=$(x[0]); if(b){ b.title=x[1]; b.setAttribute("aria-label",x[1]); } });
    actions.insertBefore(fileGroup, actions.firstChild);
    const oldExport = workspace.querySelector(".export-actions"); if (oldExport) oldExport.hidden = true;
    const tip = workspace.querySelector(".workspace-tip"); if (tip) tip.hidden = true;

    // 3) Barra de status (zoom e ajuste passam para ela).
    const status = document.createElement("footer");
    status.className = "status-bar"; status.id = "statusBar";
    status.innerHTML = '<span class="st-tool" id="stTool"></span><span class="st-sep"></span><span id="stDoc"></span><span class="st-sep"></span><span id="stSel"></span><span class="st-grow"></span><span class="st-zoom" id="stZoom"></span>';
    editorMain.appendChild(status);
    const zoomHost = status.querySelector("#stZoom");
    const zoomControl = workspace.querySelector(".zoom-control"); if (zoomControl) zoomHost.appendChild(zoomControl);
    const fit = $("zoomFit"); if (fit) zoomHost.appendChild(fit);
    const heading = workspace.querySelector(".workspace-heading"); if (heading) heading.classList.add("compact-heading");

    const TOOLS = { select: "Selecionar", pencil: "Lápis", lasso: "Laço", eraser: "Borracha", eyedropper: "Conta-gotas", hand: "Mão", text: "Texto", pen: "Bézier", image: "Imagem" };
    function refreshStatus() {
        const active = document.querySelector(".tool-rail-button.active[data-editor-tool]");
        const tool = active ? TOOLS[active.dataset.editorTool] || active.title : "Selecionar";
        $("stTool").textContent = "Ferramenta: " + tool;
        $("stDoc").textContent = "Prancheta " + (canvas.dataset.artboardWidth || canvas.clientWidth) + " × " + (canvas.dataset.artboardHeight || canvas.clientHeight) + " px";
        let sel = []; try { sel = getSelectedShapes(); } catch (e) { sel = []; }
        const total = getOrderedShapes().length;
        let text = total + (total === 1 ? " elemento" : " elementos");
        if (sel.length === 1) {
            const s = sel[0];
            text = "1 selecionado · " + (s.dataset.type || "") + " · " + Math.round(parseFloat(s.style.left) || 0) + ", " + Math.round(parseFloat(s.style.top) || 0) + " px";
        } else if (sel.length > 1) text = sel.length + " selecionados · " + total + " no total";
        $("stSel").textContent = text;
    }
    let raf = 0;
    function scheduleStatus() { cancelAnimationFrame(raf); raf = requestAnimationFrame(refreshStatus); }
    document.addEventListener("pointerup", scheduleStatus, true);
    document.addEventListener("keyup", scheduleStatus, true);
    document.addEventListener("click", scheduleStatus, true);
    new MutationObserver(scheduleStatus).observe(canvas, { childList: true, attributes: true, attributeFilter: ["data-artboard-width", "data-artboard-height"] });
    refreshStatus();

    // 4) Miniatura de cor nas camadas.
    const prevLayers = renderLayers;
    renderLayers = function() {
        const r = prevLayers.apply(this, arguments);
        try {
            const items = getOrderedShapes().slice().reverse();
            layersList.querySelectorAll(".layer-item").forEach(function(row, i) {
                const shape = items[i]; const sw = row.querySelector(".layer-item-icon");
                if (!shape || !sw) return;
                const color = shape.dataset.color || shape.style.backgroundColor || "";
                if (color && shape.dataset.type !== "image") sw.style.setProperty("--sw", color);
                sw.classList.add("has-swatch");
            });
        } catch (e) { /* visual apenas */ }
        return r;
    };
    renderLayers();

    // 5) Barra de menus (cada item aciona um recurso que já existe).
    const MENUS = [
        ["Arquivo", [["Salvar projeto", "", function() { click("saveProject"); }], ["Exportar…", "", function() { click("exportOpen"); }], ["Exportar PNG", "", function() { click("exportPNG"); }], ["Exportar SVG", "", function() { click("exportSVG"); }], ["Importar SVG…", "", function() { click("importSVG"); }], ["-"], ["Backup deste projeto", "", function() { if (window.StudioSafety) window.StudioSafety.exportCurrent(); }], ["Versões automáticas…", "", function() { if (window.StudioSafety) window.StudioSafety.showVersions(null); }], ["-"], ["Fontes…", "", function() { if (window.StudioFonts) window.StudioFonts.open(); }], ["-"], ["Voltar ao início", "", function() { click("backHomeButton"); }]]],
        ["Editar", [["Desfazer", "Ctrl+Z", function() { click("undoButton"); }], ["Refazer", "Ctrl+Y", function() { click("redoButton"); }], ["-"], ["Selecionar tudo", "Ctrl+A", function() { selectAllShapes(); }], ["Duplicar seleção", "Ctrl+D", function() { duplicateSelectedShape(); }], ["Excluir seleção", "Del", function() { click("deleteShape"); }]]],
        ["Exibir", [["Ajustar à tela", "Shift+0", function() { click("zoomFit"); }], ["Aumentar zoom", "", function() { const b = document.querySelector('[data-editor-tool="zoom-in"]'); if (b) b.click(); }], ["Diminuir zoom", "", function() { const b = document.querySelector('[data-editor-tool="zoom-out"]'); if (b) b.click(); }], ["-"], ["Réguas", "", function() { click("toggleRulers"); }, function() { return $("toggleRulers").getAttribute("aria-pressed") === "true"; }], ["Grade", "", function() { $("showGrid").click(); }, function() { return $("showGrid").checked; }], ["Encaixar na grade", "", function() { $("snapToGrid").click(); }, function() { return $("snapToGrid").checked; }], ["Limpar guias", "", function() { click("clearGuides"); }]]],
        ["Ajuda", [["Atalhos do teclado", "?", function() { click("showShortcuts"); }], ["Alternar modo Iniciante/Avançado", "", function() { click("uiLevel"); }], ["Verificar atualizações", "", function() { if (window.studioUpdate) window.studioUpdate.check(true); else showNotification("Atualizações indisponíveis neste endereço."); }]]]
    ];
    const bar = document.createElement("nav");
    bar.className = "menu-bar"; bar.setAttribute("aria-label", "Menus do editor");
    let openMenu = null;
    function closeMenus() { if (openMenu) { openMenu.pop.hidden = true; openMenu.btn.setAttribute("aria-expanded", "false"); openMenu = null; } }
    MENUS.forEach(function(menu) {
        const wrap = document.createElement("div"); wrap.className = "menu-wrap";
        const btn = document.createElement("button"); btn.type = "button"; btn.className = "menu-btn"; btn.textContent = menu[0];
        btn.setAttribute("aria-haspopup", "menu"); btn.setAttribute("aria-expanded", "false");
        const pop = document.createElement("div"); pop.className = "menu-pop"; pop.setAttribute("role", "menu"); pop.hidden = true;
        menu[1].forEach(function(item) {
            if (item[0] === "-") { const hr = document.createElement("div"); hr.className = "menu-sep"; pop.appendChild(hr); return; }
            const it = document.createElement("button"); it.type = "button"; it.className = "menu-item"; it.setAttribute("role", "menuitem");
            const label = document.createElement("span"); label.textContent = item[0];
            const key = document.createElement("kbd"); key.textContent = item[1] || "";
            it.append(label, key);
            it.addEventListener("click", function() { closeMenus(); item[2](); scheduleStatus(); });
            it._state = item[3]; pop.appendChild(it);
        });
        function show() {
            closeMenus();
            pop.querySelectorAll(".menu-item").forEach(function(it) { if (it._state) { it.classList.toggle("checked", Boolean(it._state())); it.setAttribute("aria-checked", String(Boolean(it._state()))); } });
            pop.hidden = false; btn.setAttribute("aria-expanded", "true"); openMenu = { btn: btn, pop: pop };
        }
        btn.addEventListener("click", function() { if (openMenu && openMenu.btn === btn) closeMenus(); else show(); });
        btn.addEventListener("mouseenter", function() { if (openMenu && openMenu.btn !== btn) show(); });
        wrap.append(btn, pop); bar.appendChild(wrap);
    });
    document.addEventListener("click", function(e) { if (openMenu && !bar.contains(e.target)) closeMenus(); });
    document.addEventListener("keydown", function(e) { if (e.key === "Escape") closeMenus(); });
    topbar.insertBefore(bar, topbar.querySelector(".topbar-subtitle"));
    const subtitle = topbar.querySelector(".topbar-subtitle"); if (subtitle) subtitle.textContent = "";

    // Nome do projeto/marca no centro da barra superior.
    const title = document.createElement("span"); title.className = "top-title"; title.id = "topTitle";
    topbar.insertBefore(title, actions);
    function refreshTitle() {
        const saved = currentProjectId && getSavedProjects().find(function(p) { return p.id === currentProjectId; });
        title.textContent = (saved && saved.name) || logoName.value || "Projeto sem título";
    }
    window.refreshProjectTitle = refreshTitle;
    if (typeof logoName !== "undefined") logoName.addEventListener("input", refreshTitle);
    refreshTitle();
})();

// ===== ETAPA 25D: faixa de contexto única =====
(function studioContextRow() {
    const bar = document.getElementById("pagesBar");
    const tools = document.querySelector(".workspace .artboard-toolbar");
    if (!bar || !tools) return;
    const row = document.createElement("div");
    row.className = "context-row";
    bar.parentNode.insertBefore(row, bar);
    row.appendChild(bar);
    const sep = document.createElement("span"); sep.className = "context-sep"; sep.setAttribute("aria-hidden", "true");
    row.appendChild(sep);
    row.appendChild(tools);
})();

// Etapa 25D: botões auxiliares (modo, atalhos, guias) passam para a barra de status, liberando a faixa de contexto.
(function studioStatusTools() {
    const status = document.getElementById("statusBar");
    const zoom = document.getElementById("stZoom");
    if (!status || !zoom) return;
    const group = document.createElement("span"); group.className = "st-tools";
    ["clearGuides", "showShortcuts", "uiLevel"].forEach(function(id) { const b = document.getElementById(id); if (b) group.appendChild(b); });
    status.insertBefore(group, zoom);
})();

// ===== ETAPA 26: editor mobile touch-first (≤860px) =====
// Barra inferior + painéis deslizantes que REAPROVEITAM os controles já existentes (nada é duplicado),
// zoom por pinça, pan com dois dedos, alças maiores e ajuste ao teclado virtual (visualViewport).
(function studioMobileEditor() {
    const MQ = window.matchMedia("(max-width: 860px)");
    const body = document.body, root = document.documentElement;
    const main = document.querySelector("main.editor");
    const header = document.querySelector(".app-editor-topbar");
    if (!main || !header) return;
    const ic = function(d) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + "</svg>"; };
    const ICONS = {
        select: '<path d="M5 3l14 7-6 2-2 6z"/>',
        text: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',
        shapes: '<rect x="3.5" y="10" width="10" height="10" rx="2"/><circle cx="15.5" cy="8.5" r="5"/>',
        image: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M4 18l5-5 4 4 3-3 4 4"/>',
        library: '<path d="M12 3l2.4 5.6L20 9.3l-4.2 3.9 1.2 5.8L12 15.8 7 19l1.2-5.8L4 9.3l5.6-.7z"/>',
        draw: '<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>',
        layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 12.5l9 5 9-5"/><path d="M3 16.5l9 5 9-5"/>',
        props: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
        page: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6"/>',
        plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
        fit: '<path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4"/>',
        pencil: '<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>',
        pen: '<path d="M12 3l7 9-7 3-7-3z"/><path d="M12 15v6"/><circle cx="12" cy="10" r="1.2"/>',
        lasso: '<path d="M12 4c5 0 9 2 9 5s-4 5-9 5-9-2-9-5 4-5 9-5z" stroke-dasharray="3 2.5"/><path d="M9 14c-1 3 0 5 2 6"/>',
        eraser: '<path d="M8 20h12"/><path d="M5 15l9-9a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3l-8 8H8z"/><path d="M9 11l5 5"/>',
        eyedropper: '<path d="M16 4a2 2 0 0 1 3 3l-2 2-3-3z"/><path d="M14 8l-9 9v3h3l9-9"/>',
        hand: '<path d="M8 12V6a1.5 1.5 0 0 1 3 0v5m0-6V4a1.5 1.5 0 0 1 3 0v7m0-5a1.5 1.5 0 0 1 3 0v8c0 4-2 6-5 6-3 0-4-1.5-6-4l-1.5-3a1.5 1.5 0 0 1 2.5-1.5L8 14"/>',
        file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>'
    };
    const TITLES = { props: "Propriedades", layers: "Camadas", page: "Prancheta e formato", shapes: "Formas", library: "Elementos", draw: "Desenho e ferramentas", menu: "Menu" };
    const $ = function(id) { return document.getElementById(id); };
    const railShapesBtn = $("railShapesButton"), railLibBtn = $("railLibraryButton");
    const shapesFlyout = $("railShapesFlyout"), libFlyout = $("libraryFlyout");
    let sheet = "";

    // ---- cabeçalho: rótulos acessíveis dos botões só com ícone + botão de menu ----
    [["backHomeButton", "Voltar ao início"], ["undoButton", "Desfazer"], ["redoButton", "Refazer"], ["saveProject", "Salvar projeto"], ["exportOpen", "Exportar"]].forEach(function(p) {
        const el = $(p[0]); if (el) el.setAttribute("aria-label", p[1]);
    });
    const more = document.createElement("button");
    more.type = "button"; more.id = "mobMore"; more.textContent = "⋯"; more.setAttribute("aria-label", "Mais opções (importar, exportar, grade…)");
    header.querySelector(".top-actions").appendChild(more);

    // ---- barra inferior ----
    const bar = document.createElement("nav");
    bar.id = "mobBar"; bar.setAttribute("aria-label", "Ferramentas do editor");
    const TABS = [
        ["select", "Selecionar", "select"], ["text", "Texto", "text"], ["shapes", "Formas", "shapes"], ["image", "Imagem", "image"],
        ["library", "Elementos", "library"], ["draw", "Desenho", "draw"], ["layers", "Camadas", "layers"], ["props", "Ajustes", "props"], ["page", "Prancheta", "page"]
    ];
    TABS.forEach(function(t) {
        const b = document.createElement("button");
        b.type = "button"; b.className = "mob-tab"; b.dataset.mob = t[0]; b.setAttribute("aria-label", t[1]);
        b.innerHTML = ic(ICONS[t[2]]) + "<span>" + t[1] + "</span>";
        bar.appendChild(b);
    });
    const head = document.createElement("div");
    head.id = "mobSheetHead";
    head.innerHTML = '<strong id="mobSheetTitle"></strong><button type="button" id="mobSheetClose" aria-label="Fechar painel">✕</button>';
    const drawSheet = document.createElement("div"); drawSheet.id = "mobDrawSheet";
    const menuSheet = document.createElement("div"); menuSheet.id = "mobMenuSheet";
    main.appendChild(head); main.appendChild(drawSheet); main.appendChild(menuSheet); main.appendChild(bar);

    function toolButton(tool) { return document.querySelector('[data-editor-tool="' + tool + '"]'); }
    [["pencil", "Lápis"], ["pen", "Bézier"], ["lasso", "Laço"], ["eraser", "Borracha"], ["eyedropper", "Conta-gotas"], ["hand", "Mão"]].forEach(function(t) {
        const b = document.createElement("button");
        b.type = "button"; b.dataset.mobTool = t[0]; b.innerHTML = ic(ICONS[t[0]]) + "<span>" + t[1] + "</span>";
        b.addEventListener("click", function() { const tb = toolButton(t[0]); if (tb) tb.click(); closeSheet(); syncBar(); });
        drawSheet.appendChild(b);
    });
    const MENU = [
        ["Exportar…", "exportOpen"], ["Exportar PNG", "exportPNG"], ["Exportar SVG", "exportSVG"], ["Importar SVG", "importSVG"], ["Backup do projeto", "safetyBackup"], ["Versões automáticas", "safetyVersions"],
        ["Grade", "showGrid", true], ["Encaixar na grade", "snapToGrid", true], ["Modo simples/avançado", "uiLevel"], ["Limpar guias", "clearGuides"], ["Início", "backHomeButton"]
    ];
    MENU.forEach(function(m) {
        const b = document.createElement("button");
        b.type = "button"; b.dataset.mobTarget = m[1]; b.dataset.toggle = m[2] ? "1" : "";
        b.innerHTML = "<span>" + m[0] + "</span>";
        b.addEventListener("click", function() {
            const t = $(m[1]); if (t) t.click();
            if (m[2]) refreshMenu(); else closeSheet();
        });
        menuSheet.appendChild(b);
    });
    const fontsItem = document.createElement("button");
    fontsItem.type = "button"; fontsItem.innerHTML = "<span>Fontes</span>";
    fontsItem.addEventListener("click", function() { closeSheet(); if (window.StudioFonts) window.StudioFonts.open(); });
    menuSheet.appendChild(fontsItem);
    const updateItem = document.createElement("button");
    updateItem.type = "button"; updateItem.innerHTML = "<span>Verificar atualizações</span>";
    updateItem.addEventListener("click", function() { closeSheet(); if (window.studioUpdate) window.studioUpdate.check(true); else showNotification("Atualizações indisponíveis neste endereço."); });
    menuSheet.appendChild(updateItem);
    function refreshMenu() {
        menuSheet.querySelectorAll("button").forEach(function(b) {
            const t = $(b.dataset.mobTarget);
            if (b.dataset.toggle) b.setAttribute("aria-pressed", String(!!(t && t.checked)));
            if (b.dataset.mobTarget === "uiLevel" && t) b.querySelector("span").textContent = t.textContent.trim() || "Modo simples/avançado";
        });
    }

    // ---- zoom flutuante (alternativa acessível à pinça) ----
    const zoomBox = document.createElement("div");
    zoomBox.id = "mobZoom";
    zoomBox.innerHTML = '<button type="button" data-z="-" aria-label="Diminuir zoom">' + ic(ICONS.minus) + '</button><output id="mobZoomValue" aria-live="off">100%</output><button type="button" data-z="+" aria-label="Aumentar zoom">' + ic(ICONS.plus) + '</button><button type="button" data-z="fit" aria-label="Ajustar prancheta à tela">' + ic(ICONS.fit) + "</button>";
    main.querySelector(".workspace").appendChild(zoomBox);
    function setZoom(v) {
        v = Math.max(Number(zoomRange.min), Math.min(Number(zoomRange.max), Math.round(v)));
        if (String(v) === zoomRange.value) return;
        zoomRange.value = String(v);
        zoomRange.dispatchEvent(new Event("input", { bubbles: true }));
    }
    zoomBox.addEventListener("click", function(e) {
        const b = e.target.closest("button"); if (!b) return;
        if (b.dataset.z === "fit") fitZoom(); else setZoom(Number(zoomRange.value) + (b.dataset.z === "+" ? 10 : -10));
    });
    function syncZoom() {
        const z = parseFloat(canvas.style.zoom) || Number(zoomRange.value) || 100;
        canvas.style.setProperty("--inv", String(100 / z));
        $("mobZoomValue").textContent = Math.round(z) + "%";
    }
    zoomRange.addEventListener("input", syncZoom);

    // ---- painéis ----
    function syncBar() {
        const toolActive = function(name) { const b = toolButton(name); return !!(b && b.classList.contains("active")); };
        const drawActive = ["pencil", "pen", "lasso", "eraser", "eyedropper", "hand"].some(toolActive);
        bar.querySelectorAll(".mob-tab").forEach(function(b) {
            const k = b.dataset.mob;
            let on = sheet === k;
            if (!sheet && k === "select") on = toolActive("select") && !drawActive;
            if (!sheet && k === "draw") on = drawActive;
            b.classList.toggle("active", on);
            b.setAttribute("aria-pressed", String(on));
        });
        drawSheet.querySelectorAll("button").forEach(function(b) { b.classList.toggle("active", toolActive(b.dataset.mobTool)); });
        const n = (typeof getSelectedShapes === "function") ? getSelectedShapes().length : 0;
        bar.querySelector('[data-mob="props"]').classList.toggle("has-sel", n > 0);
    }
    function moveContextRow() {
        const row = document.querySelector(".context-row"); if (!row) return;
        const ws = main.querySelector(".workspace");
        if (MQ.matches) { if (row.parentNode !== main) main.insertBefore(row, head); }
        else if (row.parentNode !== ws) ws.insertBefore(row, ws.querySelector(".ruler-shell"));
    }
    function openSheet(name) {
        if (sheet === name) { closeSheet(); return; }
        if (name !== "shapes" && !shapesFlyout.hidden) shapesFlyout.hidden = true;
        if (name !== "library" && !libFlyout.hidden) libFlyout.hidden = true;
        sheet = name;
        body.dataset.mobSheet = name;
        $("mobSheetTitle").textContent = TITLES[name] || "";
        if (name === "shapes" && shapesFlyout.hidden) railShapesBtn.click();
        if (name === "library" && libFlyout.hidden) railLibBtn.click();
        if (name === "menu") refreshMenu();
        syncBar();
    }
    function closeSheet() {
        if (!sheet) return;
        if (sheet === "shapes") shapesFlyout.hidden = true;
        if (sheet === "library") { libFlyout.hidden = true; railLibBtn.classList.remove("active"); }
        sheet = ""; delete body.dataset.mobSheet; syncBar();
    }
    new MutationObserver(function() { if (sheet === "shapes" && shapesFlyout.hidden) closeSheet(); }).observe(shapesFlyout, { attributes: true, attributeFilter: ["hidden"] });
    new MutationObserver(function() { if (sheet === "library" && libFlyout.hidden) closeSheet(); }).observe(libFlyout, { attributes: true, attributeFilter: ["hidden"] });
    $("mobSheetClose").addEventListener("click", function(e) { e.stopPropagation(); closeSheet(); });
    more.addEventListener("click", function(e) { e.stopPropagation(); openSheet("menu"); });
    bar.addEventListener("click", function(e) {
        e.stopPropagation();
        const b = e.target.closest(".mob-tab"); if (!b) return;
        const k = b.dataset.mob;
        if (k === "select") { closeSheet(); const t = toolButton("select"); if (t) t.click(); syncBar(); }
        else if (k === "text") { closeSheet(); const t = toolButton("text"); if (t) t.click(); setTimeout(function() { openSheet("props"); }, 60); }
        else if (k === "image") { closeSheet(); const t = toolButton("image"); if (t) t.click(); syncBar(); }
        else openSheet(k);
    });
    // arrastar o cabeçalho do painel para baixo fecha
    (function() {
        let y0 = null;
        head.addEventListener("pointerdown", function(e) { if (e.target.closest("button")) return; y0 = e.clientY; try { head.setPointerCapture(e.pointerId); } catch (x) {} });
        head.addEventListener("pointermove", function(e) { if (y0 !== null && e.clientY - y0 > 36) { y0 = null; closeSheet(); } });
        head.addEventListener("pointerup", function() { y0 = null; });
        head.addEventListener("pointercancel", function() { y0 = null; });
    })();
    document.querySelectorAll("[data-editor-tool]").forEach(function(b) { new MutationObserver(syncBar).observe(b, { attributes: true, attributeFilter: ["class"] }); });

    // ---- barra de ações da seleção: botão "Ajustes" + limites dentro da área de trabalho ----
    const cb = $("contextBar");
    if (cb) {
        const edit = document.createElement("button");
        edit.type = "button"; edit.className = "mob-only"; edit.textContent = "✎"; edit.title = "Editar propriedades"; edit.setAttribute("aria-label", "Editar propriedades do elemento");
        edit.addEventListener("pointerdown", function(e) { e.stopPropagation(); });
        edit.addEventListener("click", function(e) { e.stopPropagation(); if (sheet !== "props") openSheet("props"); const ta = $("textContent"); if (ta && !$("textProperties").hidden) setTimeout(function() { ta.focus(); }, 80); });
        cb.insertBefore(edit, cb.firstChild);
        const basePos = positionContextBar;
        positionContextBar = function() {
            basePos.apply(this, arguments);
            if (!MQ.matches || cb.hidden) return;
            const vp = canvasViewport.getBoundingClientRect(), h = cb.offsetHeight, w = cb.offsetWidth;
            let top = parseFloat(cb.style.top) || 0, left = parseFloat(cb.style.left) || 0;
            const sr = selectionBox.getBoundingClientRect();
            if (top + h <= sr.top + 2) top = sr.top - h - 62;           // acima da alça de rotação
            if (top < vp.top + 4) top = sr.bottom + 16;                 // sem espaço: abaixo do elemento
            top = Math.max(vp.top + 4, Math.min(top, vp.bottom - h - 62));
            left = Math.max(vp.left + 4, Math.min(left, vp.right - w - 4));
            cb.style.top = top + "px"; cb.style.left = left + "px";
        };
    }
    // a prancheta é reajustada quando um painel abre/fecha: a barra de ações acompanha
    new ResizeObserver(function() { if (MQ.matches) requestAnimationFrame(function() { try { updateSelectionBox(); } catch (x) {} }); }).observe(canvasViewport);
    const baseUSB = updateSelectionBox;
    updateSelectionBox = function() {
        baseUSB.apply(this, arguments);
        if (!MQ.matches) return;
        syncZoom();
        selectionBox.classList.toggle("tiny", selectionBox.offsetWidth * (parseFloat(canvas.style.zoom) / 100 || 1) < 90 || selectionBox.offsetHeight * (parseFloat(canvas.style.zoom) / 100 || 1) < 90);
        syncBar();
    };

    // ---- gestos: pinça (zoom) e dois dedos (pan). Um dedo continua selecionando/movendo/desenhando. ----
    const pts = new Map(), blocked = new Set();
    let g = null, selSnap = [];
    function two() { const a = Array.from(pts.values()); return a.length >= 2 ? [a[0], a[1]] : null; }
    function geo(a, b) { return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
    canvasViewport.addEventListener("pointerdown", function(e) {
        if (!MQ.matches || e.pointerType === "mouse") return;
        if (e.isPrimary) { pts.clear(); blocked.clear(); g = null; window.__studioGesture = false; }   // novo toque inicial: descarta resíduos
        if (pts.size === 0) { try { selSnap = getSelectedShapes().slice(); } catch (x) { selSnap = []; } }
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pts.size === 2) {
            // o 1º dedo de uma pinça pode ter desmarcado o elemento (toque em área vazia): devolve a seleção
            try {
                if (selSnap.length && !getSelectedShapes().length) {
                    selectShape(selSnap[0]);
                    selSnap.slice(1).forEach(function(o) { extraSelection.add(o); o.classList.add("selected"); });
                    updateSelectionBox();
                }
            } catch (x) {}
            const t = two(), s = geo(t[0], t[1]), r = canvasViewport.getBoundingClientRect();
            const z = (parseFloat(canvas.style.zoom) || 100);
            g = { d0: s.d, z0: z, mx: s.x, my: s.y, cx: (canvasViewport.scrollLeft + s.x - r.left) / (z / 100), cy: (canvasViewport.scrollTop + s.y - r.top) / (z / 100), sl: canvasViewport.scrollLeft, st: canvasViewport.scrollTop };
            pts.forEach(function(_, id) { blocked.add(id); });
            window.__studioGesture = true;
        }
        if (pts.size >= 2) { e.stopPropagation(); e.preventDefault(); }
    }, true);
    window.addEventListener("pointermove", function(e) {
        if (!pts.has(e.pointerId)) return;
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (blocked.has(e.pointerId)) e.stopImmediatePropagation();
        if (!g) return;
        const t = two(); if (!t) return;
        const s = geo(t[0], t[1]), r = canvasViewport.getBoundingClientRect();
        const z = Math.max(Number(zoomRange.min), Math.min(Number(zoomRange.max), Math.round(g.z0 * s.d / g.d0)));
        if (String(z) !== zoomRange.value) { zoomRange.value = String(z); zoomRange.dispatchEvent(new Event("input", { bubbles: true })); }
        const zz = (parseFloat(canvas.style.zoom) || z) / 100;
        canvasViewport.scrollLeft = g.cx * zz - (s.x - r.left);
        canvasViewport.scrollTop = g.cy * zz - (s.y - r.top);
        e.preventDefault();
    }, true);
    function release(e) {
        pts.delete(e.pointerId); blocked.delete(e.pointerId);
        if (pts.size < 2 && g) { g = null; window.__studioGesture = false; }
    }
    window.addEventListener("pointerup", release, true);
    window.addEventListener("pointercancel", release, true);

    // ---- teclado virtual / visualViewport ----
    // Rola só o painel (nunca a página): scrollIntoView também deslocaria contêineres com overflow:hidden e quebraria o layout.
    function reveal(el) {
        const box = el.closest(".properties, .context-row, #libraryFlyout, #mobMenuSheet"); if (!box) return;
        const scroller = (box.scrollHeight > box.clientHeight + 2) ? box : (box.querySelector(".props-scroll, .layers-dock-body") || box);
        const r = el.getBoundingClientRect(), b = scroller.getBoundingClientRect();
        if (r.top < b.top + 8 || r.bottom > b.bottom - 8) scroller.scrollTop += (r.top + r.height / 2) - (b.top + b.height / 2);
    }
    [main, body, root].forEach(function(n) { n.addEventListener("scroll", function() { if (MQ.matches && body.classList.contains("mob-ed")) { n.scrollTop = 0; n.scrollLeft = 0; } }); });
    function vvSync() {
        const v = window.visualViewport;
        const h = v ? v.height : innerHeight;
        root.style.setProperty("--vvh", Math.round(h) + "px");
        root.style.setProperty("--vvt", Math.round(v ? v.offsetTop : 0) + "px");
        const kb = !!v && (innerHeight - v.height > 140);
        body.classList.toggle("mob-kb", kb && MQ.matches);
        if (kb && MQ.matches) {
            const a = document.activeElement;
            if (a && a.matches && a.matches("input, textarea, select")) setTimeout(function() { reveal(a); }, 60);
        }
    }
    if (window.visualViewport) { visualViewport.addEventListener("resize", vvSync); visualViewport.addEventListener("scroll", vvSync); }
    window.addEventListener("resize", vvSync);
    document.addEventListener("focusin", function(e) {
        if (!MQ.matches || !e.target.matches || !e.target.matches("input, textarea, select")) return;
        if (e.target.closest(".properties, .context-row, #libraryFlyout")) setTimeout(function() { reveal(e.target); }, 320);
    });

    // ---- ativar/desativar o modo mobile (largura ≤860px com o editor aberto) ----
    function apply() {
        const on = MQ.matches && !main.hidden;
        body.classList.toggle("mob-ed", on);
        moveContextRow();
        zoomRange.step = MQ.matches ? "1" : "5";
        if (!on) { closeSheet(); body.classList.remove("mob-kb"); }
        if (MQ.matches) vvSync(); else { root.style.removeProperty("--vvh"); root.style.removeProperty("--vvt"); }
        syncZoom(); syncBar();
    }
    new MutationObserver(apply).observe(main, { attributes: true, attributeFilter: ["hidden"] });
    (MQ.addEventListener ? MQ.addEventListener("change", apply) : MQ.addListener(apply));
    apply();
    // ---- barra inferior: setas avisam que há mais ferramentas e levam até elas (também por toque) ----
    const arrows = [-1, 1].map(function(dir) {
        const a = document.createElement("button");
        a.type = "button"; a.className = "mob-more-tools " + (dir < 0 ? "prev" : "next"); a.hidden = true;
        a.textContent = dir < 0 ? "‹" : "›";
        a.setAttribute("aria-label", dir < 0 ? "Ferramentas anteriores" : "Mais ferramentas");
        a.addEventListener("click", function() { bar.scrollBy({ left: dir * Math.max(120, bar.clientWidth - 150), behavior: "smooth" }); });
        if (dir < 0) bar.insertBefore(a, bar.firstChild); else bar.appendChild(a);
        return a;
    });
    function syncArrows() {
        const max = bar.scrollWidth - bar.clientWidth;
        arrows[0].hidden = bar.scrollLeft <= 2;
        arrows[1].hidden = bar.scrollLeft >= max - 2;
    }
    bar.addEventListener("scroll", syncArrows, { passive: true });
    new ResizeObserver(syncArrows).observe(bar);

    window.studioMobile = { open: openSheet, close: closeSheet, isOn: function() { return body.classList.contains("mob-ed"); } };
})();

// ===== ETAPA 27: biblioteca de modelos profissionais (vetoriais, 100% editáveis, sem fotos externas) =====
(function studioTemplates27() {
    const g = LT.grad, sh = LT.shadow, R = LT.rect, C = LT.circle, H = LT.hex, T = LT.text;
    const BR = ["#6633ff", "#32baff"];
    const list = [];
    function add(t) { t.search = (t.search || "") + " " + t.title.toLowerCase(); list.push(t); }

    // ---------- formas vetoriais (viram caminhos editáveis no editor) ----------
    function norm(n, vw, vh) { return { x: n.x / vw, y: n.y / vh, i: n.i ? [n.i[0] / vw, n.i[1] / vh] : null, o: n.o ? [n.o[0] / vw, n.o[1] / vh] : null, smooth: !!(n.i || n.o) }; }
    // P: caminho SVG ("d") desenhado numa caixa vw×vh e colocado em (x,y) com tamanho w×h
    function P(d, vw, vh, x, y, w, h, color, o) {
        const subs = parseSvgPathData(d);
        const path = { closed: subs[0].closed, nodes: subs[0].nodes.map(function(n) { return norm(n, vw, vh); }) };
        if (subs.length > 1) path.sub = subs.slice(1).map(function(s) { return { closed: s.closed, nodes: s.nodes.map(function(n) { return norm(n, vw, vh); }) }; });
        return Object.assign({ type: "path", x: x + w / 2, y: y + h / 2, w: w, h: h, color: color, path: path }, o);
    }
    function ico(id, cx, cy, size, color, o) {
        const ic = LIBRARY_ICONS.find(function(e) { return e.id === id; });
        return Object.assign({ type: "path", x: cx, y: cy, w: size, h: size, color: color, path: ic.path }, o);
    }
    function rr(x, y, w, h, r, color, o) { return P(rrD(w, h, r), w, h, x, y, w, h, color, o); }
    function rrD(w, h, r) {
        r = Math.min(r, w / 2, h / 2);
        return "M" + r + " 0H" + (w - r) + "A" + r + " " + r + " 0 0 1 " + w + " " + r + "V" + (h - r) + "A" + r + " " + r + " 0 0 1 " + (w - r) + " " + h + "H" + r + "A" + r + " " + r + " 0 0 1 0 " + (h - r) + "V" + r + "A" + r + " " + r + " 0 0 1 " + r + " 0Z";
    }
    function ell(cx, cy, rx, ry, color, o) { return P("M" + rx * 2 + " " + ry + "A" + rx + " " + ry + " 0 1 1 0 " + ry + "A" + rx + " " + ry + " 0 1 1 " + rx * 2 + " " + ry + "Z", rx * 2, ry * 2, cx - rx, cy - ry, rx * 2, ry * 2, color, o); }
    function arch(x, y, w, h, color, o) { return P("M0 " + h + "V" + w / 2 + "A" + w / 2 + " " + w / 2 + " 0 0 1 " + w + " " + w / 2 + "V" + h + "Z", w, h, x, y, w, h, color, o); }
    function blob(x, y, w, h, color, o) { return P("M50 3C74 1 97 19 96 46C95 73 77 98 49 96C22 94 3 76 4 49C5 25 27 5 50 3Z", 100, 100, x, y, w, h, color, o); }
    function blob2(x, y, w, h, color, o) { return P("M62 4C85 10 98 34 92 58C86 82 64 98 40 92C16 86 2 62 8 38C14 14 40 -2 62 4Z", 100, 100, x, y, w, h, color, o); }
    // faixa com borda inferior ondulada (preenche de y até y+h)
    function wave(x, y, w, h, color, o) { return P("M0 0H" + w + "V" + h * .62 + "C" + w * .82 + " " + h * 1.02 + " " + w * .7 + " " + h * .12 + " " + w * .5 + " " + h * .5 + "S" + w * .18 + " " + h * 1.0 + " 0 " + h * .45 + "Z", w, h, x, y, w, h, color, o); }
    // faixa com borda superior ondulada (preenche de y até y+h)
    function waveTop(x, y, w, h, color, o) { return P("M0 " + h + "V" + h * .4 + "C" + w * .2 + " " + h * .05 + " " + w * .32 + " " + h * .85 + " " + w * .52 + " " + h * .5 + "S" + w * .82 + " " + h * .0 + " " + w + " " + h * .38 + "V" + h + "Z", w, h, x, y, w, h, color, o); }
    function mount(x, y, w, h, color, o) { return P("M0 " + h + "L" + w * .3 + " " + h * .35 + "L" + w * .42 + " " + h * .52 + "L" + w * .62 + " 0L" + w * .85 + " " + h * .5 + "L" + w * .93 + " " + h * .38 + "L" + w + " " + h * .55 + "V" + h + "Z", w, h, x, y, w, h, color, o); }
    function leaf(cx, cy, w, h, rot, color, o) { return P("M0 " + h + "C0 " + h * .35 + " " + w * .4 + " 0 " + w + " 0C" + w + " " + h * .65 + " " + w * .6 + " " + h + " 0 " + h + "Z", w, h, cx - w / 2, cy - h / 2, w, h, color, Object.assign({ rot: rot }, o)); }
    function line(x, y, w, h, color, o) { return R(x, y, w, h, color, o); }
    function dots(x, y, cols, rows, gap, d, color, opacity) {
        const out = [];
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push(C(x + c * gap, y + r * gap, d, color, { opacity: opacity === undefined ? 1 : opacity }));
        return out;
    }
    function flat(arr) { return arr.reduce(function(a, b) { return a.concat(Array.isArray(b) ? flat(b) : [b]); }, []); }
    function btn(label, cx, cy, w, h, bg, fg, size, o) { return [rr(cx - w / 2, cy - h / 2, w, h, h / 2, bg, o), T(label, cx, cy, w, size || 22, fg, { weight: "700", spacing: 2 })]; }
    function tpl(id, title, category, label, size, bg, search, items, extra) { add(Object.assign({ id: id, title: title, category: category, label: label, size: size, bg: bg, search: search, items: flat(items) }, extra || {})); }
    // ---------- fim das ferramentas ----------

    // =================== LOGOS ===================
    tpl("logo-circulo", "Logo círculo gradiente", "logo", "Logo · Quadrado", [800, 800], "#ffffff", "logo marca círculo gradiente letra inicial moderno", [
        C(400, 300, 330, "#6633ff", { opacity: 0.1 }),
        C(400, 300, 290, "#6633ff", { gradient: g("linear", 135, BR[0], BR[1]), shadow: sh(0, 22, 40, "#6633ff", 0.35) }),
        C(400, 300, 252, "#ffffff", { strokeWidth: 3, strokeColor: "#ffffff", opacity: 0.45 }),
        T("S", 400, 300, 260, 190, "#ffffff", { weight: "700", font: "Georgia" }),
        ico("brilho", 540, 175, 46, "#ffffff", { opacity: 0.9 }),
        T("SUA MARCA", 400, 580, 720, 64, "#0b0d14", { weight: "700", spacing: 9 }),
        line(300, 636, 200, 3, "#6633ff", { gradient: g("linear", 90, BR[0], BR[1]) }),
        T("SLOGAN DA SUA EMPRESA", 400, 690, 720, 22, "#6b7280", { spacing: 6 })
    ]);
    tpl("logo-hexagono", "Logo hexágono", "logo", "Logo · Quadrado", [800, 800], "#0b0d14", "logo marca hexágono tecnologia escuro startup", [
        H(400, 310, 350, 306, "#32baff", { gradient: g("linear", 90, BR[1], BR[0]), shadow: sh(0, 0, 50, "#32baff", 0.4) }),
        H(400, 310, 322, 280, "#0b0d14"),
        H(400, 310, 250, 218, "#32baff", { gradient: g("linear", 135, BR[0], BR[1]), opacity: 0.18 }),
        T("N", 400, 310, 220, 150, "#ffffff", { weight: "700" }),
        T("NOME", 400, 580, 720, 76, "#ffffff", { weight: "700", spacing: 16 }),
        line(240, 636, 320, 2, "#32baff", { opacity: 0.6 }),
        T("CONSULTORIA & DESIGN", 400, 685, 720, 20, "#32baff", { spacing: 9 })
    ]);
    tpl("logo-monograma", "Logo monograma", "logo", "Logo · Quadrado", [800, 800], "#f5efe6", "logo monograma ateliê elegante anel luxo", [
        C(400, 300, 330, "#3b2f2f", { strokeWidth: 10, strokeColor: "#3b2f2f" }),
        C(400, 300, 296, "#b89b70", { strokeWidth: 3, strokeColor: "#b89b70" }),
        ico("gema", 400, 168, 26, "#b89b70"),
        ico("gema", 400, 432, 26, "#b89b70", { rot: 180 }),
        T("AB", 400, 300, 260, 120, "#3b2f2f", { weight: "700", font: "Georgia", spacing: 4 }),
        T("ATELIÊ BELLA", 400, 570, 720, 52, "#3b2f2f", { weight: "700", font: "Georgia", spacing: 8 }),
        line(300, 622, 80, 2, "#b89b70"), ico("gema", 400, 623, 14, "#b89b70"), line(420, 622, 80, 2, "#b89b70"),
        T("ALTA COSTURA  ·  DESDE 2026", 400, 676, 720, 18, "#8b7658", { spacing: 7 })
    ]);
    tpl("logo-folha", "Logo natureza", "logo", "Logo · Quadrado", [800, 800], "#eef3e8", "logo natureza eco orgânico folha sustentável vegano saudável", [
        C(400, 290, 300, "#2f5d3a", { opacity: 0.12 }),
        leaf(350, 300, 150, 210, -18, "#2f5d3a", { gradient: g("linear", 160, "#4c8b55", "#2f5d3a") }),
        leaf(455, 270, 150, 210, 18, "#7fb069", { gradient: g("linear", 160, "#a3cf8c", "#6aa05a") }),
        line(393, 360, 14, 70, "#2f5d3a"),
        T("raiz verde", 400, 545, 720, 92, "#2f5d3a", { weight: "700", font: "Georgia", spacing: 1 }),
        T("PRODUTOS NATURAIS E SUSTENTÁVEIS", 400, 625, 720, 20, "#5b7a5f", { spacing: 6 }),
        line(360, 670, 80, 3, "#7fb069")
    ]);
    tpl("logo-cafe", "Logo cafeteria", "logo", "Logo · Quadrado", [800, 800], "#2a1d17", "logo café cafeteria selo emblema padaria restaurante", [
        C(400, 330, 520, "#f2e4cf", { strokeWidth: 8, strokeColor: "#f2e4cf" }),
        C(400, 330, 480, "#c28f5c", { strokeWidth: 2, strokeColor: "#c28f5c" }),
        ell(400, 320, 80, 112, "#c28f5c", { rot: 28, gradient: g("linear", 135, "#e0b27c", "#a06d3d") }),
        P("M60 0C20 50 90 80 40 150", 100, 150, 352, 252, 100, 150, "#2a1d17", { rot: 28, fillNone: true, strokeWidth: 10, strokeColor: "#2a1d17" }),
        T("CAFÉ", 400, 195, 400, 40, "#f2e4cf", { weight: "700", spacing: 18 }),
        T("TORRA ARTESANAL", 400, 468, 400, 22, "#f2e4cf", { weight: "700", spacing: 8 }),
        T("Grão & Aroma", 400, 655, 720, 70, "#f2e4cf", { weight: "700", font: "Georgia" }),
        T("DESDE 2026", 400, 725, 720, 18, "#c28f5c", { spacing: 10 })
    ]);
    tpl("logo-tech", "Logo tecnologia", "logo", "Logo · Quadrado", [800, 800], "#f6f7fb", "logo tecnologia software startup app moderno geométrico", [
        rr(265, 160, 190, 190, 46, "#32baff", { rot: 0, opacity: 0.55 }),
        rr(345, 240, 190, 190, 46, "#6633ff", { gradient: g("linear", 135, "#7a4dff", "#4a1fe0"), shadow: sh(0, 18, 30, "#6633ff", 0.35) }),
        rr(305, 200, 110, 110, 30, "#ffffff", { opacity: 0.9 }),
        T("nexo", 400, 575, 720, 120, "#0b0d14", { weight: "700", spacing: -2 }),
        T("SOLUÇÕES EM TECNOLOGIA", 400, 665, 720, 22, "#6b7280", { spacing: 8 })
    ]);
    tpl("logo-barbearia", "Logo barbearia", "logo", "Logo · Quadrado", [800, 800], "#121212", "logo barbearia barba emblema escudo vintage masculino", [
        ico("escudo", 400, 300, 380, "#121212", { fillNone: true, strokeWidth: 8, strokeColor: "#c9a45c" }),
        ico("escudo", 400, 300, 340, "#c9a45c", { fillNone: true, strokeWidth: 2, strokeColor: "#c9a45c" }),
        T("B", 400, 292, 200, 190, "#c9a45c", { weight: "700", font: "Georgia" }),
        ico("estrela", 400, 175, 34, "#c9a45c"),
        T("BARBEARIA", 400, 575, 720, 84, "#f4ead2", { weight: "700", spacing: 6 }),
        line(160, 640, 200, 3, "#c9a45c"), ico("estrela", 400, 641, 18, "#c9a45c"), line(440, 640, 200, 3, "#c9a45c"),
        T("OLD SCHOOL  ·  EST. 2026", 400, 695, 720, 20, "#c9a45c", { spacing: 8 })
    ]);

    // =================== CARTÕES ===================
    tpl("cartao-frente", "Cartão de visita — frente", "card", "Cartão · 1050×600", [1050, 600], "#ffffff", "cartão de visita frente profissional contato designer", [
        R(0, 0, 36, 600, "#6633ff", { gradient: g("linear", 180, BR[0], BR[1]) }),
        C(930, 60, 360, "#6633ff", { opacity: 0.07 }), C(1010, 160, 200, "#32baff", { opacity: 0.1 }),
        H(190, 130, 110, 96, "#6633ff", { gradient: g("linear", 135, BR[0], BR[1]) }),
        T("M", 190, 130, 90, 54, "#ffffff", { weight: "700", font: "Georgia" }),
        T("MARIA SOUZA", 340, 300, 520, 58, "#0b0d14", { weight: "700", spacing: 3, align: "left" }),
        T("DESIGNER DE MARCA", 340, 352, 520, 22, "#6633ff", { weight: "700", spacing: 6, align: "left" }),
        line(110, 400, 70, 4, "#32baff"),
        T("maria@seudominio.com\n(11) 90000-0000\nseudominio.com", 340, 490, 520, 24, "#4b5563", { align: "left", lh: "1.55" })
    ]);
    tpl("cartao-verso", "Cartão de visita — verso", "card", "Cartão · 1050×600", [1050, 600], "#0b0d14", "cartão de visita verso logo escuro", [
        C(900, 80, 460, "#6633ff", { opacity: 0.3 }), C(140, 560, 360, "#32baff", { opacity: 0.18 }),
        C(525, 230, 150, "#6633ff", { gradient: g("linear", 135, BR[0], BR[1]), shadow: sh(0, 12, 26, "#6633ff", 0.45) }),
        C(525, 230, 130, "#ffffff", { strokeWidth: 2, strokeColor: "#ffffff", opacity: 0.4 }),
        T("S", 525, 230, 140, 90, "#ffffff", { weight: "700", font: "Georgia" }),
        T("SUA MARCA", 525, 400, 800, 58, "#ffffff", { weight: "700", spacing: 12 }),
        T("slogan ou endereço do negócio", 525, 468, 800, 22, "#9aa4bf", { spacing: 3 }),
        line(475, 520, 100, 4, "#32baff")
    ]);
    tpl("cartao-minimal", "Cartão minimalista", "card", "Cartão · 1050×600", [1050, 600], "#f4efe8", "cartão de visita minimalista elegante advogado consultor clean", [
        line(70, 70, 910, 2, "#1f1b16", { opacity: 0.8 }), line(70, 530, 910, 2, "#1f1b16", { opacity: 0.8 }),
        T("Dr. Rafael Moreira", 70 + 330, 250, 660, 66, "#1f1b16", { font: "Georgia", align: "left" }),
        T("ADVOCACIA  ·  CONSULTORIA", 70 + 330, 320, 660, 20, "#8b7658", { weight: "700", spacing: 7, align: "left" }),
        T("OAB/SP 000.000\nrafael@seudominio.com\n(11) 90000-0000", 70 + 330, 440, 660, 22, "#4b4338", { align: "left", lh: "1.6" }),
        C(870, 300, 190, "#1f1b16", { strokeWidth: 3, strokeColor: "#1f1b16" }),
        T("RM", 870, 300, 170, 70, "#1f1b16", { weight: "700", font: "Georgia", spacing: 2 })
    ]);

    // =================== BANNERS ===================
    tpl("banner-site", "Banner de site", "banner", "Banner · 1500×500", [1500, 500], "#0b0d14", "banner site cabeçalho capa tecnologia startup software", [
        R(0, 0, 1500, 500, "#111522", { gradient: g("linear", 120, "#1a1250", "#0b0d14") }),
        C(1250, 110, 560, "#6633ff", { opacity: 0.28 }), C(1420, 440, 320, "#32baff", { opacity: 0.2 }),
        rr(900, 70, 470, 350, 28, "#151a2e", { shadow: sh(0, 24, 40, "#000000", 0.5) }),
        C(940, 108, 14, "#ff5f57"), C(968, 108, 14, "#febc2e"), C(996, 108, 14, "#28c840"),
        rr(940, 150, 200, 14, 7, "#2a3150"), rr(940, 176, 130, 14, 7, "#2a3150"),
        [0, 1, 2, 3, 4].map(function(k) { const hh = [70, 120, 95, 170, 140][k]; return rr(945 + k * 76, 390 - hh, 50, hh, 12, "#32baff", { gradient: g("linear", 180, BR[1], BR[0]) }); }),
        rr(1215, 215, 215, 118, 24, "#ffffff", { shadow: sh(0, 16, 28, "#000000", 0.35) }),
        T("+128%", 1322, 262, 190, 52, "#0b0d14", { weight: "700" }), T("visitas este mês", 1322, 308, 190, 18, "#6b7280"),
        T("SOLUÇÕES DIGITAIS", 405, 112, 640, 20, "#32baff", { weight: "700", spacing: 7, align: "left" }),
        T("Transforme ideias\nem resultados", 405, 235, 640, 68, "#ffffff", { weight: "700", align: "left", lh: "1.08" }),
        T("Plataforma simples para criar, publicar e crescer.", 405, 345, 640, 24, "#b7c0d4", { align: "left" }),
        btn("COMEÇAR AGORA", 235, 425, 270, 62, "#6633ff", "#ffffff", 18, { gradient: g("linear", 90, BR[0], BR[1]) })
    ]);
    tpl("anuncio-promo", "Anúncio promocional", "banner", "Banner · 1200×628", [1200, 628], "#fff3e6", "anúncio promoção desconto loja banner verão oferta", [
        R(690, 0, 510, 628, "#ff6b35", { gradient: g("linear", 160, "#ff8a4c", "#f2490f") }),
        C(1090, 90, 300, "#ffffff", { opacity: 0.12 }), C(780, 560, 220, "#ffd166", { opacity: 0.9 }),
        dots(80, 70, 5, 3, 26, 8, "#ff6b35", 0.5),
        ico("selo", 945, 314, 430, "#ffd166", { rot: 8, shadow: sh(0, 14, 26, "#7a2a00", 0.3) }),
        T("40%", 945, 300, 330, 120, "#1f2937", { weight: "700", spacing: -4 }), T("OFF", 945, 395, 260, 48, "#1f2937", { weight: "700", spacing: 8 }),
        T("OFERTA DE VERÃO", 345, 150, 560, 22, "#ff6b35", { weight: "700", spacing: 7, align: "left" }),
        T("PROMOÇÃO\nDE VERÃO", 345, 285, 560, 80, "#1f2937", { weight: "700", spacing: -2, align: "left", lh: "1.02" }),
        T("Até 40% de desconto em toda a loja.\nSó até o fim do mês!", 345, 440, 560, 26, "#4b5563", { align: "left", lh: "1.4" }),
        btn("COMPRE AGORA", 190, 545, 260, 66, "#1f2937", "#ffffff", 20)
    ]);
    tpl("banner-liquidacao", "Banner de liquidação", "banner", "Banner · 1500×500", [1500, 500], "#ffd400", "banner liquidação promoção loja varejo desconto black amarelo", [
        P("M250 0H500V500H70Z", 500, 500, 1000, 0, 500, 500, "#0b0d14"), P("M205 0H240L60 500H25Z", 500, 500, 1000, 0, 500, 500, "#0b0d14"),
        ico("etiqueta", 1330, 250, 240, "#ffd400", { rot: -12 }), T("%", 1335, 252, 140, 110, "#0b0d14", { weight: "700", rot: -12 }),
        T("GRANDE", 325, 95, 450, 34, "#0b0d14", { weight: "700", spacing: 14, align: "left" }),
        T("LIQUIDAÇÃO", 560, 225, 940, 138, "#0b0d14", { weight: "700", align: "left", spacing: -3 }),
        rr(100, 340, 400, 96, 48, "#0b0d14"), T("ATÉ 70% OFF", 300, 388, 380, 40, "#ffd400", { weight: "700", spacing: 2 }),
        T("EM TODA A LOJA · SÓ ESTA SEMANA", 800, 388, 560, 21, "#0b0d14", { weight: "700", spacing: 3, align: "left" })
    ]);
    tpl("banner-turismo", "Banner de viagem", "banner", "Banner · 1200×628", [1200, 628], "#2b1b5a", "banner viagem turismo pôr do sol praia pacote férias agência", [
        R(0, 0, 1200, 628, "#2b1b5a", { gradient: g("linear", 180, "#2b1b5a", "#ff8a5b") }),
        C(840, 355, 300, "#ffd28a", { opacity: 0.35 }), C(840, 355, 220, "#ffe9b8", { shadow: sh(0, 0, 40, "#ffb36b", 0.8) }),
        dots(620, 60, 6, 2, 80, 5, "#ffffff", 0.7),
        mount(380, 300, 640, 260, "#4a2f7a"), mount(-60, 340, 700, 260, "#34205f"), mount(700, 380, 560, 220, "#27184d"),
        R(0, 520, 1200, 108, "#1b1040"), R(540, 555, 160, 5, "#ff8a5b", { opacity: 0.6 }), R(480, 585, 280, 5, "#ffd28a", { opacity: 0.5 }),
        T("EXPLORE O MUNDO", 330, 145, 560, 20, "#ffd28a", { weight: "700", spacing: 8, align: "left" }),
        T("Descubra seu\npróximo destino", 380, 270, 640, 70, "#ffffff", { font: "Georgia", italic: true, align: "left", lh: "1.1" }),
        btn("VER PACOTES", 200, 420, 250, 62, "#ffd28a", "#2b1b5a", 18)
    ]);

    // =================== REDES SOCIAIS ===================
    tpl("story-live", "Story ao vivo", "social", "Redes sociais · Story", [1080, 1920], "#0b0d14", "story instagram vertical live evento gradiente transmissão", [
        R(0, 0, 1080, 1920, "#6633ff", { gradient: g("linear", 160, "#6633ff", "#0b0d14") }),
        C(540, 700, 980, "#ffffff", { strokeWidth: 2, strokeColor: "#ffffff", opacity: 0.1 }), C(540, 700, 720, "#ffffff", { strokeWidth: 2, strokeColor: "#ffffff", opacity: 0.16 }),
        C(540, 700, 480, "#32baff", { opacity: 0.22 }),
        C(540, 700, 330, "#6633ff", { gradient: g("linear", 135, BR[0], BR[1]), shadow: sh(0, 24, 50, "#000000", 0.4) }),
        ico("play", 560, 700, 140, "#ffffff"),
        rr(410, 300, 260, 76, 38, "#ff3b5c"), C(458, 338, 22, "#ffffff"), T("AO VIVO", 566, 338, 180, 30, "#ffffff", { weight: "700", spacing: 4 }),
        ico("brilho", 200, 560, 60, "#bdefff", { opacity: 0.8 }), ico("brilho", 880, 880, 44, "#ffffff", { opacity: 0.7 }), ico("brilho", 830, 470, 30, "#bdefff", { opacity: 0.6 }),
        T("SEXTA-FEIRA  ·  20H", 540, 1130, 900, 32, "#bdefff", { weight: "700", spacing: 10 }),
        T("LIVE\nESPECIAL", 540, 1380, 1010, 160, "#ffffff", { weight: "700", spacing: -4, lh: "0.98" }),
        T("Perguntas, bastidores e novidades ao vivo", 540, 1640, 900, 38, "#e5e7ff"),
        btn("ATIVE O LEMBRETE", 540, 1740, 560, 100, "#ffffff", "#0b0d14", 30)
    ]);
    tpl("post-citacao", "Post de citação", "social", "Redes sociais · Quadrado", [1080, 1080], "#111522", "post citação frase quadrado instagram inspiração motivação", [
        R(0, 0, 1080, 1080, "#111522", { gradient: g("linear", 135, "#171a3a", "#0b0d14") }),
        C(1000, 90, 520, "#6633ff", { opacity: 0.25 }), C(60, 1040, 380, "#32baff", { opacity: 0.14 }),
        dots(840, 800, 5, 5, 34, 7, "#ffffff", 0.18),
        T("“", 215, 300, 260, 420, "#32baff", { font: "Georgia", weight: "700", align: "left", opacity: 0.9 }),
        T("O design é a\nforma mais\ninteligente de\ncontar uma história.", 540, 590, 840, 78, "#ffffff", { font: "Georgia", align: "left", lh: "1.2" }),
        line(120, 880, 120, 6, "#6633ff", { gradient: g("linear", 90, BR[0], BR[1]) }),
        C(165, 970, 84, "#6633ff", { gradient: g("linear", 135, BR[0], BR[1]) }), T("A", 165, 970, 80, 38, "#ffffff", { weight: "700" }),
        T("NOME DO AUTOR", 495, 955, 520, 28, "#ffffff", { weight: "700", spacing: 5, align: "left" }),
        T("Cargo ou @perfil", 495, 995, 520, 22, "#9aa4bf", { align: "left" })
    ]);
    tpl("post-lancamento", "Post de lançamento", "social", "Redes sociais · Quadrado", [1080, 1080], "#f1eee6", "post redes sociais lançamento produto coleção beleza cosméticos minimalista", [
        arch(560, 110, 410, 860, "#d8c7ae", { gradient: g("linear", 180, "#ecddc6", "#c9a77d") }),
        C(765, 430, 230, "#f6ead7"), C(765, 430, 170, "#f1d6a6", { opacity: 0.8 }),
        leaf(705, 800, 130, 270, -22, "#7a8f5a"), leaf(835, 810, 120, 250, 22, "#a3b57c"), leaf(770, 760, 100, 230, 0, "#5f7345"),
        R(640, 900, 250, 70, "#c9a77d", { opacity: 0.0 }),
        T("STUDIO / BEAUTY", 330, 150, 440, 22, "#8b7658", { weight: "700", spacing: 6, align: "left" }),
        T("NOVA\nCOLEÇÃO", 330, 385, 470, 90, "#20231f", { weight: "700", font: "Georgia", spacing: -2, align: "left", lh: "1.02" }),
        T("CUIDADO QUE\nREVELA SUA ESSÊNCIA", 330, 600, 440, 22, "#5d5d54", { spacing: 3, align: "left", lh: "1.5" }),
        line(100, 700, 110, 3, "#b89b70"),
        btn("DESCUBRA AGORA", 265, 840, 330, 70, "#20231f", "#f1eee6", 18),
        T("@seuperfil  ·  disponível em 2026", 330, 985, 440, 18, "#8b7658", { align: "left", spacing: 1 })
    ], { legacy: "product" });
    tpl("post-promocional", "Post promocional", "social", "Redes sociais · Quadrado", [1080, 1080], "#f6e4c7", "post promoção restaurante comida oferta pizza pizzaria delivery", [
        C(690, 640, 700, "#e9b872", { opacity: 0.45 }),
        C(690, 640, 640, "#d98c3b", { shadow: sh(0, 24, 40, "#592d1c", 0.35) }), C(690, 640, 560, "#f3c75a", { gradient: g("radial", 0, "#f8d67a", "#eeb63c") }),
        [[600, 520], [770, 560], [650, 720], [820, 730], [740, 430], [560, 640], [880, 620]].map(function(p) { return C(p[0], p[1], 96, "#d1432f", { shadow: sh(0, 6, 10, "#6b1b10", 0.3) }); }),
        [[600, 520], [770, 560], [650, 720], [820, 730], [740, 430], [560, 640], [880, 620]].map(function(p) { return C(p[0], p[1], 62, "#e8644d", { opacity: 0.9 }); }),
        leaf(700, 620, 40, 70, 30, "#3f8f3a"), leaf(720, 640, 40, 70, -50, "#4aa145"), leaf(600, 610, 36, 62, 70, "#3f8f3a"), leaf(800, 640, 36, 62, 10, "#4aa145"), leaf(690, 780, 40, 70, 120, "#3f8f3a"),
        T("SABOR EM DOBRO", 335, 110, 500, 22, "#b24d2f", { weight: "700", spacing: 7, align: "left" }),
        T("HOJE TEM\nPROMOÇÃO", 380, 215, 600, 84, "#592d1c", { weight: "700", align: "left", lh: "1.02", spacing: -2 }),
        T("2 PIZZAS\nGRANDES", 270, 480, 340, 44, "#592d1c", { weight: "700", spacing: 3, align: "left", lh: "1.15" }),
        ico("selo", 270, 760, 300, "#d1432f", { rot: -8, shadow: sh(0, 12, 20, "#6b1b10", 0.35) }),
        T("R$\n59,90", 270, 762, 220, 58, "#ffffff", { weight: "700", lh: "1", rot: -8, spacing: -1 }),
        btn("PEÇA JÁ  →", 235, 975, 300, 76, "#592d1c", "#f6e4c7", 24)
    ], { legacy: "food" });
    tpl("post-combo", "Post combo hambúrguer", "food", "Restaurantes · Quadrado", [1080, 1080], "#e63946", "post combo hambúrguer lanchonete hamburgueria delivery fast food", [
        R(0, 0, 1080, 1080, "#e63946", { gradient: g("linear", 160, "#f0525d", "#c1121f") }),
        C(540, 640, 760, "#ffd166", { opacity: 0.22 }), dots(900, 90, 4, 4, 30, 8, "#ffffff", 0.35),
        arch(320, 340, 440, 220, "#e0993f", { gradient: g("linear", 180, "#f0b45c", "#d1862c"), shadow: sh(0, 10, 18, "#7a0d17", 0.35) }),
        [[420, 400, 24], [500, 380, 16], [590, 395, -30], [660, 420, 10], [460, 450, 40], [560, 440, -10]].map(function(s) { return ell(s[0], s[1], 17, 9, "#fff1cf", { rot: s[2] }); }),
        wave(310, 548, 460, 62, "#5cb85c"),
        P("M0 0H470L430 44L360 22L290 62L220 22L150 56L80 18L30 46Z", 470, 66, 305, 585, 470, 66, "#ffc93c"),
        rr(320, 612, 440, 84, 42, "#5a2d1a", { shadow: sh(0, 8, 14, "#3b130a", 0.4) }),
        rr(330, 690, 420, 30, 15, "#c1121f", { opacity: 0.0 }),
        rr(315, 700, 450, 86, 36, "#e0993f", { gradient: g("linear", 180, "#e8a64e", "#c47a22") }),
        T("COMBO", 375, 130, 600, 112, "#ffffff", { weight: "700", align: "left", spacing: -3 }),
        T("DA CASA", 375, 238, 600, 70, "#ffd166", { weight: "700", align: "left", spacing: 1 }),
        T("Burger artesanal + batata + refri", 540, 880, 880, 30, "#ffffff", { weight: "700" }),
        rr(300, 930, 480, 110, 55, "#ffd166"), T("R$ 29,90", 540, 985, 460, 64, "#7a0d17", { weight: "700", spacing: -1 })
    ]);
    tpl("post-dica", "Post dica de carrossel", "social", "Redes sociais · Retrato 4:5", [1080, 1350], "#6633ff", "post carrossel dica capa educativo infoproduto marketing redes sociais", [
        R(0, 0, 1080, 1350, "#6633ff", { gradient: g("linear", 160, "#7a4dff", "#2a0fa0") }),
        T("5", 850, 470, 420, 600, "#ffffff", { weight: "700", opacity: 0.1 }),
        C(1000, 1250, 480, "#32baff", { opacity: 0.2 }),
        rr(90, 110, 250, 64, 32, "#ffffff", { opacity: 0.18 }), T("DICA RÁPIDA", 215, 142, 240, 22, "#ffffff", { weight: "700", spacing: 4 }),
        T("5 dicas para\ncrescer nas\nredes sociais", 540, 440, 900, 96, "#ffffff", { weight: "700", align: "left", lh: "1.08" }),
        rr(90, 720, 900, 440, 44, "#ffffff", { shadow: sh(0, 24, 40, "#000000", 0.3) }),
        [0, 1, 2].map(function(k) {
            const y = 800 + k * 130;
            return [C(170, y + 20, 64, "#6633ff", { gradient: g("linear", 135, BR[0], BR[1]) }), ico("check", 170, y + 20, 32, "#ffffff"),
                T(["Poste com constância", "Conte histórias reais", "Converse nos comentários"][k], 560, y + 20, 640, 34, "#0b0d14", { weight: "700", align: "left" })];
        }),
        T("ARRASTE PARA O LADO", 440, 1255, 700, 24, "#ffffff", { weight: "700", spacing: 6, align: "left" }), ico("seta-direita", 840, 1255, 70, "#ffffff")
    ]);
    tpl("story-cardapio", "Story cardápio do dia", "food", "Restaurantes · Story", [1080, 1920], "#1b2a22", "story cardápio prato do dia restaurante almoço menu executivo", [
        R(0, 0, 1080, 1920, "#1b2a22", { gradient: g("linear", 180, "#22382c", "#141f19") }),
        leaf(130, 210, 160, 330, -35, "#2f5d3a"), leaf(240, 170, 130, 260, 10, "#3f7a4c"), leaf(960, 300, 150, 300, 40, "#2f5d3a"),
        T("CARDÁPIO DO DIA", 540, 400, 900, 30, "#e9c98d", { weight: "700", spacing: 12 }),
        T("Hoje no\nnosso menu", 540, 590, 900, 110, "#f6ecd9", { font: "Georgia", italic: true, lh: "1.05" }),
        [0, 1, 2, 3].map(function(k) {
            const y = 900 + k * 190;
            return [T(["Risoto de cogumelos", "Filé à parmegiana", "Salmão grelhado", "Mousse de maracujá"][k], 360, y, 560, 40, "#f6ecd9", { font: "Georgia", align: "left" }),
                T(["R$ 42", "R$ 38", "R$ 56", "R$ 18"][k], 900, y, 200, 40, "#e9c98d", { weight: "700", align: "right" }),
                T(["arroz arbóreo, cogumelos frescos", "com arroz, fritas e salada", "legumes assados e molho cítrico", "sobremesa da casa"][k], 360, y + 52, 560, 24, "#a9b8ad", { align: "left" }),
                line(100, y + 100, 880, 2, "#e9c98d", { opacity: 0.25 })];
        }),
        btn("PEÇA PELO WHATSAPP", 540, 1700, 640, 100, "#e9c98d", "#1b2a22", 28)
    ]);

    // =================== COMÉRCIO ===================
    tpl("post-blackfriday", "Post Black Friday", "shop", "Comércio · Quadrado", [1080, 1080], "#0b0d14", "post black friday promoção loja varejo desconto ofertas e-commerce", [
        R(0, 0, 1080, 1080, "#0b0d14", { gradient: g("linear", 150, "#1b1b1b", "#050505") }),
        C(1040, 80, 560, "#ffd400", { opacity: 0.1 }), C(40, 1020, 420, "#ffd400", { opacity: 0.08 }),
        P("M0 150L1080 90V130L0 190Z", 1080, 200, 0, 0, 1080, 200, "#ffd400"), P("M0 60L1080 0V40L0 100Z", 1080, 100, 0, 930, 1080, 100, "#ffd400"),
        T("SÓ ATÉ DOMINGO", 540, 255, 800, 28, "#ffd400", { weight: "700", spacing: 12 }),
        T("BLACK", 540, 430, 980, 220, "#ffffff", { weight: "700", spacing: -8 }),
        T("FRIDAY", 540, 640, 980, 200, "#ffd400", { weight: "700", spacing: -6 }),
        rr(240, 760, 600, 120, 60, "#ffd400"), T("ATÉ 70% OFF", 540, 820, 560, 66, "#0b0d14", { weight: "700", spacing: -1 }),
        ico("etiqueta", 120, 830, 120, "#ffd400", { rot: -15 }), ico("raio", 960, 830, 120, "#ffd400", { rot: 12 }),
        T("@sualoja  ·  frete grátis acima de R$ 199", 540, 915, 880, 24, "#9aa4bf", { spacing: 2 })
    ]);
    tpl("story-oferta", "Story oferta relâmpago", "shop", "Comércio · Story", [1080, 1920], "#e63946", "story oferta relâmpago promoção loja só hoje cronômetro varejo", [
        R(0, 0, 1080, 1920, "#e63946", { gradient: g("linear", 160, "#ff5a5f", "#a4161a") }),
        C(540, 760, 900, "#ffffff", { opacity: 0.08 }), C(540, 760, 620, "#ffffff", { opacity: 0.1 }),
        ico("raio", 540, 520, 440, "#ffd166", { shadow: sh(0, 18, 30, "#5a0a10", 0.4) }),
        T("OFERTA\nRELÂMPAGO", 540, 960, 980, 140, "#ffffff", { weight: "700", spacing: -4, lh: "0.98" }),
        T("SÓ HOJE", 540, 1180, 600, 60, "#ffd166", { weight: "700", spacing: 14 }),
        [0, 1, 2].map(function(k) { return [rr(210 + k * 230, 1290, 190, 190, 28, "#ffffff", { opacity: 0.95 }), T(["02", "45", "19"][k], 305 + k * 230, 1370, 170, 100, "#a4161a", { weight: "700" }), T(["HORAS", "MIN", "SEG"][k], 305 + k * 230, 1448, 170, 20, "#6b7280", { weight: "700", spacing: 3 })]; }),
        btn("COMPRE AGORA", 540, 1690, 640, 110, "#ffd166", "#5a0a10", 34)
    ]);
    tpl("cartaz-ofertas", "Cartaz de ofertas", "shop", "Comércio · A4 vertical", [794, 1123], "#fff8e1", "cartaz ofertas semana mercado supermercado padaria loja preços varejo", [
        R(0, 0, 794, 330, "#e63946", { gradient: g("linear", 160, "#f0525d", "#b3121c") }),
        waveTop(0, 280, 794, 90, "#fff8e1"),
        dots(60, 60, 4, 2, 22, 7, "#ffffff", 0.4), dots(660, 60, 4, 2, 22, 7, "#ffffff", 0.4),
        T("OFERTAS", 397, 130, 740, 120, "#ffffff", { weight: "700", spacing: -3 }),
        T("DA SEMANA", 397, 235, 740, 62, "#ffd166", { weight: "700", spacing: 8 }),
        [0, 1, 2].map(function(k) {
            const x = 50 + k * 240, nomes = ["Produto A", "Produto B", "Produto C"], pr = ["9,90", "14,50", "6,99"];
            return [rr(x, 400, 215, 480, 28, "#ffffff", { shadow: sh(0, 10, 20, "#7a5a00", 0.18) }),
                C(x + 107, 530, 150, "#ffe9a8"), C(x + 107, 530, 100, "#ffd166"), ico("estrela", x + 107, 530, 60, "#ffffff"),
                T(nomes[k], x + 107, 665, 190, 28, "#1f2937", { weight: "700" }), T("unidade · 500g", x + 107, 698, 190, 18, "#6b7280"),
                rr(x + 22, 740, 171, 100, 22, "#e63946"), T("R$", x + 52, 790, 50, 22, "#ffffff", { weight: "700" }), T(pr[k], x + 130, 790, 130, 48, "#ffffff", { weight: "700", spacing: -2 })];
        }),
        rr(50, 930, 694, 110, 30, "#1f2937"), T("VÁLIDO ATÉ O FIM DO ESTOQUE", 397, 972, 640, 24, "#ffd166", { weight: "700", spacing: 4 }), T("Rua Exemplo, 123  ·  (11) 90000-0000", 397, 1010, 640, 20, "#ffffff"),
        T("*imagens meramente ilustrativas", 397, 1085, 640, 15, "#8a7a4a")
    ]);
    tpl("cupom-desconto", "Cupom de desconto", "promo", "Promocional · 1200×500", [1200, 500], "#f3f4f6", "cupom vale desconto ticket brinde fidelidade promoção voucher", [
        rr(60, 60, 1080, 380, 36, "#6633ff", { gradient: g("linear", 120, "#6633ff", "#32baff"), shadow: sh(0, 16, 30, "#3a1aa8", 0.35) }),
        C(60, 250, 70, "#f3f4f6"), C(1140, 250, 70, "#f3f4f6"),
        [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function(k) { return R(838, 95 + k * 34, 5, 20, "#ffffff", { opacity: 0.6 }); }),
        T("VALE-PRESENTE", 380, 150, 500, 24, "#ffffff", { weight: "700", spacing: 9, align: "left" }),
        T("R$ 50", 380, 270, 560, 150, "#ffffff", { weight: "700", spacing: -4, align: "left" }),
        T("de desconto na sua próxima compra", 380, 380, 560, 26, "#e5e7ff", { align: "left" }),
        T("CÓDIGO", 990, 175, 260, 22, "#e5e7ff", { weight: "700", spacing: 6 }),
        rr(880, 205, 220, 70, 16, "#ffffff"), T("BEMVINDO", 990, 240, 210, 32, "#6633ff", { weight: "700", spacing: 3 }),
        T("Válido até 31/12", 990, 335, 260, 20, "#e5e7ff")
    ]);

    // =================== BELEZA ===================
    tpl("post-beleza", "Post estúdio de beleza", "beauty", "Beleza · Quadrado", [1080, 1080], "#f8e6e1", "post beleza salão estúdio manicure cabelo estética rosa agendamento", [
        C(880, 200, 520, "#f2c4bb", { opacity: 0.55 }), C(150, 940, 420, "#f2c4bb", { opacity: 0.4 }),
        arch(560, 150, 380, 780, "#e8b4a8", { gradient: g("linear", 180, "#f3cfc6", "#d99a8b") }),
        C(750, 440, 190, "#fbeae5"),
        leaf(650, 790, 110, 240, -25, "#a8b890"), leaf(840, 800, 110, 240, 25, "#8aa074"), leaf(745, 760, 90, 210, 0, "#6f8a5c"),
        ico("brilho", 610, 280, 44, "#ffffff", { opacity: 0.9 }), ico("brilho", 890, 600, 30, "#ffffff", { opacity: 0.9 }),
        T("studio", 300, 180, 460, 36, "#a45d70", { weight: "700", spacing: 14, align: "left" }),
        T("Bella", 330, 280, 460, 150, "#5b2a3a", { font: "Georgia", italic: true, align: "left" }),
        T("CABELO  ·  UNHAS  ·  ESTÉTICA", 330, 400, 460, 20, "#8b5a68", { weight: "700", spacing: 4, align: "left" }),
        line(100, 460, 90, 3, "#a45d70"),
        T("Cuide de você\ncom quem entende.", 330, 600, 460, 46, "#5b2a3a", { font: "Georgia", align: "left", lh: "1.25" }),
        btn("AGENDE SEU HORÁRIO", 305, 800, 430, 78, "#5b2a3a", "#fbeae5", 20),
        T("@studiobella  ·  (11) 90000-0000", 330, 930, 460, 20, "#8b5a68", { align: "left" })
    ]);
    tpl("story-agendamento", "Story agenda aberta", "beauty", "Beleza · Story", [1080, 1920], "#2a1f3d", "story agenda aberta horários agendamento salão clínica barbearia beleza", [
        R(0, 0, 1080, 1920, "#2a1f3d", { gradient: g("linear", 170, "#3d2a5c", "#1c1330") }),
        C(900, 260, 520, "#f2a1c1", { opacity: 0.2 }), C(120, 1650, 480, "#8f7bff", { opacity: 0.2 }),
        T("AGENDA ABERTA", 540, 330, 900, 34, "#f2a1c1", { weight: "700", spacing: 12 }),
        T("Garanta seu\nhorário", 540, 560, 960, 120, "#ffffff", { font: "Georgia", italic: true, lh: "1.05" }),
        [["SEG", "10:00"], ["TER", "14:30"], ["QUA", "09:00"], ["QUI", "16:00"], ["SEX", "11:30"]].map(function(s, k) {
            const y = 860 + k * 150;
            return [rr(120, y - 55, 840, 110, 55, "#ffffff", { opacity: 0.1 }), C(190, y, 70, "#f2a1c1"), T(s[0], 190, y, 70, 22, "#2a1f3d", { weight: "700" }),
                T(s[1], 540, y, 400, 46, "#ffffff", { weight: "700", spacing: 3 }), ico("check", 880, y, 44, "#f2a1c1")];
        }),
        btn("RESERVE PELO WHATSAPP", 540, 1680, 720, 110, "#f2a1c1", "#2a1f3d", 30),
        T("@seuperfil", 540, 1790, 600, 26, "#c9bfe0", { spacing: 3 })
    ]);
    tpl("flyer-barbearia", "Flyer de barbearia", "beauty", "Beleza · Flyer vertical", [800, 1200], "#141414", "flyer barbearia barba corte masculino preços serviços cabelo", [
        R(0, 0, 800, 1200, "#141414", { gradient: g("linear", 180, "#1e1e1e", "#0c0c0c") }),
        P("M0 30L800 0V24L0 54Z", 800, 60, 0, 90, 800, 60, "#c9a45c"), P("M0 30L800 0V6L0 36Z", 800, 40, 0, 126, 800, 40, "#c9a45c"),
        ico("estrela", 400, 270, 46, "#c9a45c"),
        T("BARBEARIA", 400, 400, 760, 106, "#f4ead2", { weight: "700", spacing: -2 }),
        T("OLD SCHOOL", 400, 495, 740, 38, "#c9a45c", { weight: "700", spacing: 18 }),
        [["CORTE CLÁSSICO", "R$ 45"], ["BARBA COMPLETA", "R$ 35"], ["CORTE + BARBA", "R$ 70"], ["PIGMENTAÇÃO", "R$ 40"]].map(function(s, k) {
            const y = 650 + k * 95;
            return [T(s[0], 220, y, 340, 30, "#f4ead2", { weight: "700", spacing: 3, align: "left" }), T(s[1], 590, y, 200, 34, "#c9a45c", { weight: "700", align: "right" }), line(70, y + 42, 660, 2, "#c9a45c", { opacity: 0.4 })];
        }),
        rr(180, 1065, 440, 80, 40, "#c9a45c"), T("AGENDE: (11) 90000-0000", 400, 1105, 420, 22, "#141414", { weight: "700", spacing: 2 }),
        T("Rua Exemplo, 123  ·  Seg a Sáb, 9h às 20h", 400, 1170, 700, 17, "#8a8372", { spacing: 1 })
    ]);

    // =================== TURISMO ===================
    tpl("post-viagem", "Post pacote de viagem", "travel", "Turismo · Retrato 4:5", [1080, 1350], "#0f4c5c", "post pacote viagem turismo praia férias agência destino promoção", [
        R(0, 0, 1080, 1350, "#0f4c5c", { gradient: g("linear", 180, "#16859a", "#0a2f3a") }),
        C(540, 560, 640, "#ffe3a3", { opacity: 0.2 }), C(540, 560, 460, "#ffd28a", { gradient: g("linear", 180, "#ffe9b8", "#ff9a5b"), shadow: sh(0, 0, 50, "#ffb36b", 0.6) }),
        R(0, 560, 1080, 20, "#0a2f3a", { opacity: 0 }),
        wave(0, 560, 1080, 120, "#0f6b80"), wave(0, 650, 1080, 140, "#0b5568"), wave(0, 760, 1080, 160, "#08404f"),
        ico("brilho", 190, 330, 46, "#ffffff", { opacity: 0.8 }), ico("brilho", 880, 250, 30, "#ffffff", { opacity: 0.7 }),
        T("PACOTE ESPECIAL", 540, 120, 800, 26, "#ffd28a", { weight: "700", spacing: 12 }),
        T("Bali", 540, 215, 800, 130, "#ffffff", { font: "Georgia", italic: true }),
        T("7 DIAS  ·  AÉREO + HOTEL + CAFÉ DA MANHÃ", 540, 1000, 900, 24, "#ffffff", { weight: "700", spacing: 3 }),
        T("a partir de", 540, 1075, 500, 26, "#bfe3ea"), T("R$ 4.999", 540, 1150, 800, 100, "#ffd28a", { weight: "700", spacing: -2 }),
        btn("RESERVE AGORA", 540, 1275, 420, 70, "#ffffff", "#0a2f3a", 22)
    ]);
    tpl("story-destino", "Story explore o mundo", "travel", "Turismo · Story", [1080, 1920], "#1a1240", "story viagem destino montanha aventura turismo explore", [
        R(0, 0, 1080, 1920, "#1a1240", { gradient: g("linear", 180, "#1a1240", "#e0678a") }),
        dots(80, 120, 8, 3, 130, 6, "#ffffff", 0.7),
        C(540, 1150, 520, "#ffd9a0", { opacity: 0.3 }), C(540, 1150, 380, "#ffe9c4"),
        mount(-100, 1050, 900, 520, "#5b3a86"), mount(380, 1120, 800, 460, "#3e2a6b"), mount(-200, 1250, 1000, 480, "#2a1d52"),
        R(0, 1580, 1080, 340, "#150e33"), mount(200, 1450, 700, 200, "#1d1340"),
        T("AVENTURA", 540, 350, 980, 150, "#ffffff", { weight: "700", spacing: -4 }),
        T("ESPERA POR VOCÊ", 540, 470, 900, 52, "#ffd9a0", { weight: "700", spacing: 8 }),
        T("Explore o mundo", 540, 700, 800, 80, "#ffffff", { font: "Georgia", italic: true }),
        btn("DESLIZE PARA CIMA", 540, 1720, 560, 100, "#ffd9a0", "#1a1240", 28)
    ]);

    // =================== EVENTOS, FLYERS E ESCOLAR ===================
    tpl("flyer-evento", "Flyer de evento", "flyer", "Flyer · Vertical", [800, 1200], "#120b1b", "flyer evento festa balada noite música show dj convite", [
        R(0, 0, 800, 1200, "#120b1b", { gradient: g("linear", 170, "#2a1250", "#0b0614") }),
        C(400, 430, 760, "#ffffff", { strokeWidth: 2, strokeColor: "#ffffff", opacity: 0.08 }), C(400, 430, 560, "#ffffff", { strokeWidth: 2, strokeColor: "#ffffff", opacity: 0.12 }),
        C(400, 430, 520, "#ff3d9a", { opacity: 0.22 }),
        C(400, 430, 300, "#c9c6ff", { gradient: g("linear", 135, "#f4f2ff", "#6b5bd6"), shadow: sh(0, 0, 60, "#ff3d9a", 0.7) }),
        [-110, -55, 0, 55, 110].map(function(d) { const w = 2 * Math.sqrt(150 * 150 - d * d); return R(400 - w / 2, 430 + d - 1.5, w, 3, "#2a1250", { opacity: 0.3 }); }),
        [-80, 0, 80].map(function(d) { return ell(400 + d, 430, 22, 148, "#2a1250", { opacity: 0.12 }); }),
        ico("brilho", 190, 250, 70, "#ffd27a"), ico("brilho", 620, 600, 54, "#ff9ad0"), ico("brilho", 640, 250, 36, "#ffffff"), ico("brilho", 170, 640, 30, "#ffffff"),
        T("VOCÊ ESTÁ CONVIDADO", 400, 120, 700, 22, "#f4d5a0", { weight: "700", spacing: 8 }),
        T("NOITE\nINESQUECÍVEL", 400, 850, 740, 82, "#ffffff", { weight: "700", spacing: -2, lh: "1.02" }),
        rr(205, 970, 390, 72, 36, "#f4d5a0"), T("SÁBADO  ·  22H", 400, 1006, 370, 28, "#2a1250", { weight: "700", spacing: 3 }),
        T("MÚSICA  •  ENCONTROS  •  EXPERIÊNCIAS", 400, 1085, 740, 17, "#d9cffb", { spacing: 3 }),
        T("LOCAL: ADICIONE O ENDEREÇO", 400, 1145, 700, 16, "#ffffff", { weight: "700", spacing: 3 })
    ], { legacy: "party" });
    tpl("convite-aniversario", "Convite de aniversário", "event", "Convite · Vertical", [800, 1200], "#fbe3dc", "convite aniversário festa criança comemoração balões parabéns", [
        C(700, 60, 360, "#ffc9c0", { opacity: 0.6 }), C(60, 1100, 340, "#ffd9a8", { opacity: 0.6 }),
        P("M0 0L190 200", 190, 200, 220, 380, 190, 200, "#713d50", { fillNone: true, strokeWidth: 3, strokeColor: "#713d50" }),
        P("M0 0L0 360", 4, 360, 400, 320, 4, 360, "#713d50", { fillNone: true, strokeWidth: 3, strokeColor: "#713d50" }),
        P("M190 0L0 190", 190, 190, 400, 380, 190, 190, "#713d50", { fillNone: true, strokeWidth: 3, strokeColor: "#713d50" }),
        ell(220, 260, 92, 118, "#ff8fab", { gradient: g("linear", 135, "#ffb3c6", "#f0587f"), shadow: sh(0, 10, 16, "#a02848", 0.25) }),
        ell(400, 200, 92, 118, "#ffc857", { gradient: g("linear", 135, "#ffe08a", "#f5a623"), shadow: sh(0, 10, 16, "#a06a10", 0.25) }),
        ell(580, 270, 92, 118, "#7ad7f0", { gradient: g("linear", 135, "#a7e8f8", "#3ba9cc"), shadow: sh(0, 10, 16, "#1c6a85", 0.25) }),
        ell(190, 220, 14, 26, "#ffffff", { opacity: 0.5, rot: 25 }), ell(370, 160, 14, 26, "#ffffff", { opacity: 0.5, rot: 25 }), ell(550, 230, 14, 26, "#ffffff", { opacity: 0.5, rot: 25 }),
        [[90, 520, 20], [700, 480, -30], [140, 800, 50], [680, 760, 10], [300, 540, 70], [520, 520, -50], [60, 340, 30], [740, 360, 60]].map(function(c, k) { return R(c[0], c[1], 26, 12, ["#ff8fab", "#ffc857", "#7ad7f0", "#a78bfa"][k % 4], { rot: c[2] }); }),
        T("UM DIA PARA CELEBRAR", 400, 655, 700, 20, "#a45d70", { weight: "700", spacing: 7 }),
        T("Você está\nconvidado!", 400, 790, 740, 84, "#713d50", { font: "Georgia", italic: true, lh: "1.05" }),
        rr(90, 925, 620, 230, 34, "#ffffff", { shadow: sh(0, 10, 22, "#a45d70", 0.2) }),
        T("MEU ANIVERSÁRIO", 400, 980, 560, 28, "#713d50", { weight: "700", spacing: 4 }),
        T("DIA 00 DE MÊS  ·  15H", 400, 1035, 560, 24, "#a45d70", { weight: "700", spacing: 2 }),
        line(350, 1070, 100, 3, "#ff8fab"),
        T("RUA, NÚMERO  ·  CIDADE", 400, 1108, 560, 20, "#713d50", { spacing: 2 })
    ], { legacy: "birthday" });
    tpl("capa-escolar", "Capa de trabalho escolar", "school", "Escolar · A4 vertical", [794, 1123], "#e9f0f3", "capa trabalho escolar escola projeto faculdade universidade a4 relatório", [
        C(660, 200, 560, "#c8dce4"), C(720, 130, 300, "#36849c"), C(560, 330, 120, "#17394e", { opacity: 0.9 }),
        dots(60, 90, 5, 4, 30, 8, "#36849c", 0.45),
        R(0, 0, 26, 1123, "#17394e"),
        T("PROJETO ESCOLAR  /  2026", 330, 470, 520, 20, "#36849c", { weight: "700", spacing: 5, align: "left" }),
        T("O FUTURO\nDA\nTECNOLOGIA", 365, 640, 600, 88, "#17394e", { weight: "700", spacing: -3, align: "left", lh: "1.0" }),
        line(90, 810, 120, 8, "#36849c"),
        T("Inovação, ciência e transformação", 355, 870, 560, 24, "#527182", { align: "left" }),
        [["ALUNO(A)", 960], ["TURMA", 1015], ["PROFESSOR(A)", 1070]].map(function(f) { return [T(f[0], 235, f[1], 260, 17, "#17394e", { weight: "700", spacing: 3, align: "left" }), line(90, f[1] + 20, 614, 2, "#17394e", { opacity: 0.35 })]; })
    ], { legacy: "school" });
    tpl("flyer-festival", "Flyer de festival", "flyer", "Flyer · Vertical", [800, 1200], "#0e1f33", "flyer festival música show banda dj ingressos line-up vinil", [
        R(0, 0, 800, 1200, "#0e1f33", { gradient: g("linear", 160, "#1c3a5e", "#1a0f36") }),
        C(400, 440, 560, "#e4ef91", { opacity: 0.1 }),
        C(400, 440, 460, "#0a0a0f", { shadow: sh(0, 24, 40, "#000000", 0.5) }),
        C(400, 440, 410, "#ffffff", { strokeWidth: 2, strokeColor: "#ffffff", opacity: 0.12 }), C(400, 440, 340, "#ffffff", { strokeWidth: 2, strokeColor: "#ffffff", opacity: 0.12 }), C(400, 440, 270, "#ffffff", { strokeWidth: 2, strokeColor: "#ffffff", opacity: 0.12 }),
        C(400, 440, 170, "#e4ef91", { gradient: g("linear", 135, "#f3fab0", "#a9d44a") }), C(400, 440, 28, "#0a0a0f"),
        [...Array(22).keys()].map(function(k) { const hh = [60, 110, 80, 150, 100, 170, 70, 130, 190, 90, 140, 60, 120, 180, 100, 150, 80, 110, 160, 70, 120, 90][k]; return rr(54 + k * 31, 840 - hh, 18, hh, 9, "#e4ef91", { opacity: 0.55 + (k % 3) * 0.15 }); }),
        T("MÚSICA  /  ARTE  /  CULTURA", 400, 110, 700, 19, "#e4ef91", { weight: "700", spacing: 7 }),
        T("VIBE\nFESTIVAL", 400, 960, 740, 112, "#ffffff", { weight: "700", spacing: -4, lh: "0.95" }),
        T("20 DE DEZEMBRO  ·  A PARTIR DAS 16H", 400, 1090, 700, 20, "#e4ef91", { weight: "700", spacing: 3 }),
        T("INGRESSOS E INFORMAÇÕES: seusite.com", 400, 1145, 680, 17, "#ffffff", { spacing: 3 })
    ], { legacy: "music" });

    // =================== SERVIÇOS ===================
    tpl("post-servico", "Post de serviços", "service", "Serviços · Quadrado", [1080, 1080], "#f3f7fd", "post serviços limpeza manutenção orçamento profissional empresa autônomo", [
        arch(610, 120, 400, 840, "#0a4da2", { gradient: g("linear", 180, "#1768d6", "#093b80") }),
        C(810, 420, 230, "#ffffff", { opacity: 0.12 }), C(810, 420, 170, "#ffffff"), ico("casa", 810, 420, 110, "#0a4da2"),
        ico("brilho", 700, 250, 40, "#ffb703"), ico("brilho", 920, 600, 30, "#ffb703"),
        rr(660, 700, 300, 150, 30, "#ffb703", { rot: -4 }), T("ORÇAMENTO\nGRÁTIS", 810, 775, 280, 38, "#0b2447", { weight: "700", spacing: 1, lh: "1.1", rot: -4 }),
        T("SERVIÇOS PROFISSIONAIS", 280, 140, 460, 20, "#1768d6", { weight: "700", spacing: 6, align: "left" }),
        T("Limpeza e\nmanutenção\nresidencial", 340, 350, 560, 84, "#0b2447", { weight: "700", spacing: -2, align: "left", lh: "1.05" }),
        [0, 1, 2].map(function(k) { return [C(130, 600 + k * 85, 48, "#1768d6"), ico("check", 130, 600 + k * 85, 24, "#ffffff"), T(["Equipe treinada", "Produtos de qualidade", "Atendimento rápido"][k], 350, 600 + k * 85, 360, 30, "#2a3a55", { weight: "700", align: "left" })]; }),
        rr(100, 890, 460, 90, 45, "#0b2447"), T("(11) 90000-0000", 330, 935, 440, 32, "#ffffff", { weight: "700", spacing: 1 }),
        T("@suaempresa  ·  seusite.com", 330, 1020, 480, 20, "#6b7a96", { align: "left", spacing: 1 })
    ]);
    tpl("panfleto-servicos", "Panfleto de serviços", "service", "Serviços · A4 vertical", [794, 1123], "#ffffff", "panfleto folheto serviços elétrica hidráulica pintura reformas manutenção profissional", [
        R(0, 0, 794, 360, "#0a4da2", { gradient: g("linear", 150, "#1768d6", "#093b80") }),
        waveTop(0, 310, 794, 100, "#ffffff"),
        C(700, 70, 260, "#ffffff", { opacity: 0.1 }), C(100, 330, 200, "#ffb703", { opacity: 0.25 }),
        T("MANUTENÇÃO E SERVIÇOS", 397, 100, 700, 20, "#ffb703", { weight: "700", spacing: 7 }),
        T("Resolvemos\npara você", 397, 215, 720, 86, "#ffffff", { weight: "700", spacing: -2, lh: "1.0" }),
        [["raio", "Elétrica", "Instalações e reparos"], ["gota", "Hidráulica", "Vazamentos e encanamento"], ["casa", "Reformas", "Pequenas e grandes obras"], ["escudo", "Garantia", "Serviço com segurança"]].map(function(s, k) {
            const x = 60 + (k % 2) * 350, y = 470 + Math.floor(k / 2) * 230;
            return [rr(x, y, 324, 200, 28, "#f3f7fd", { shadow: sh(0, 8, 16, "#0a4da2", 0.12) }), C(x + 62, y + 62, 76, "#0a4da2"), ico(s[0], x + 62, y + 62, 38, "#ffffff"),
                T(s[1], x + 235, y + 62, 200, 30, "#0b2447", { weight: "700", align: "left" }), T(s[2], x + 160, y + 135, 270, 19, "#5b6b86", { align: "left" })];
        }),
        rr(60, 960, 674, 110, 30, "#0b2447"), T("PEÇA SEU ORÇAMENTO GRÁTIS", 397, 998, 640, 22, "#ffb703", { weight: "700", spacing: 4 }), T("(11) 90000-0000  ·  seusite.com", 397, 1036, 640, 24, "#ffffff", { weight: "700" })
    ]);
    tpl("certificado", "Certificado", "service", "Documento · A4 paisagem", [1131, 800], "#fbf6ea", "certificado diploma conclusão curso participação reconhecimento", [
        rr(36, 36, 1059, 728, 8, "#b89b70", { fillNone: true, strokeWidth: 6, strokeColor: "#b89b70" }),
        rr(60, 60, 1011, 680, 4, "#b89b70", { fillNone: true, strokeWidth: 2, strokeColor: "#b89b70" }),
        ico("gema", 565, 110, 28, "#b89b70"),
        T("CERTIFICADO", 565, 180, 900, 76, "#2a2a2a", { font: "Georgia", weight: "700", spacing: 12 }),
        T("DE CONCLUSÃO", 565, 245, 600, 22, "#8b7658", { weight: "700", spacing: 12 }),
        T("Certificamos que", 565, 335, 600, 26, "#4b4338", { font: "Georgia", italic: true }),
        T("Nome do Participante", 565, 410, 900, 62, "#1f1b16", { font: "Georgia", italic: true }),
        line(305, 455, 520, 2, "#b89b70"),
        T("concluiu com êxito o curso de Nome do Curso,\ncom carga horária de 40 horas, realizado em 2026.", 565, 530, 820, 24, "#4b4338", { lh: "1.5" }),
        ico("selo", 565, 650, 120, "#c9a45c", { shadow: sh(0, 6, 10, "#7a5a1a", 0.3) }), C(565, 650, 74, "#fbf6ea", { strokeWidth: 3, strokeColor: "#fbf6ea", opacity: 0.8 }), ico("estrela", 565, 650, 44, "#fbf6ea"),
        line(130, 665, 280, 2, "#4b4338"), T("ASSINATURA", 270, 695, 280, 15, "#4b4338", { weight: "700", spacing: 4 }),
        line(720, 665, 280, 2, "#4b4338"), T("DATA", 860, 695, 280, 15, "#4b4338", { weight: "700", spacing: 4 })
    ]);
    tpl("cardapio-a4", "Cardápio impresso", "food", "Restaurantes · A4 vertical", [794, 1123], "#f7f0e3", "cardápio menu restaurante bar café impresso pratos preços", [
        R(0, 0, 794, 230, "#1b2a22", { gradient: g("linear", 150, "#24382d", "#16221b") }),
        leaf(80, 60, 120, 240, -35, "#2f5d3a"), leaf(160, 40, 90, 190, 10, "#3f7a4c"), leaf(720, 90, 110, 230, 40, "#2f5d3a"),
        T("CARDÁPIO", 397, 105, 700, 82, "#f6ecd9", { font: "Georgia", weight: "700", spacing: 10 }),
        T("SABORES DA CASA  ·  DESDE 2026", 397, 170, 700, 17, "#e9c98d", { weight: "700", spacing: 6 }),
        [["ENTRADAS", [["Bruschetta de tomate", "R$ 24"], ["Carpaccio de carne", "R$ 36"], ["Bolinho de bacalhau", "R$ 32"]]], ["PRATOS", [["Risoto de cogumelos", "R$ 52"], ["Filé ao molho madeira", "R$ 64"], ["Salmão grelhado", "R$ 68"]]], ["SOBREMESAS", [["Petit gâteau", "R$ 26"], ["Mousse de maracujá", "R$ 18"], ["Tiramisù", "R$ 24"]]]].map(function(sec, s) {
            const y0 = 290 + s * 270;
            return [T(sec[0], 397, y0, 400, 24, "#2f5d3a", { weight: "700", spacing: 10 }), line(347, y0 + 24, 100, 2, "#b89b70"),
                sec[1].map(function(it, k) { const y = y0 + 80 + k * 55; return [T(it[0], 270, y, 400, 26, "#2a2a2a", { font: "Georgia", align: "left" }), line(440, y + 8, 220, 1, "#b89b70", { opacity: 0.6 }), T(it[1], 690, y, 160, 26, "#2f5d3a", { weight: "700", align: "right" })]; })];
        }),
        T("Rua Exemplo, 123  ·  (11) 90000-0000  ·  @seurestaurante", 397, 1090, 700, 15, "#8b7658", { spacing: 1 })
    ]);

    // =================== APRESENTAÇÕES ===================
    tpl("slide-titulo", "Slide de título", "slides", "Apresentação · 16:9", [1280, 720], "#0b0d14", "slide apresentação título capa pitch reunião", [
        R(0, 0, 1280, 720, "#111522", { gradient: g("linear", 120, "#1a1250", "#0b0d14") }),
        C(1040, 300, 640, "#6633ff", { opacity: 0.3 }), C(1100, 360, 440, "#32baff", { opacity: 0.25 }), C(1010, 340, 300, "#6633ff", { gradient: g("linear", 135, BR[0], BR[1]), shadow: sh(0, 20, 40, "#000000", 0.4) }),
        C(1010, 340, 250, "#ffffff", { strokeWidth: 2, strokeColor: "#ffffff", opacity: 0.35 }), ico("brilho", 1010, 340, 120, "#ffffff"),
        dots(90, 120, 6, 2, 26, 7, "#ffffff", 0.3),
        T("APRESENTAÇÃO  ·  2026", 330, 200, 520, 20, "#32baff", { weight: "700", spacing: 8, align: "left" }),
        T("Título da sua\napresentação", 380, 340, 640, 76, "#ffffff", { weight: "700", spacing: -2, align: "left", lh: "1.05" }),
        line(90, 470, 90, 5, "#6633ff", { gradient: g("linear", 90, BR[0], BR[1]) }),
        T("Subtítulo ou descrição curta do tema", 380, 520, 640, 26, "#b7c0d4", { align: "left" }),
        T("Nome do apresentador  ·  Empresa", 380, 640, 640, 20, "#8a93ad", { align: "left", spacing: 1 })
    ]);
    tpl("slide-topicos", "Slide com três tópicos", "slides", "Apresentação · 16:9", [1280, 720], "#ffffff", "slide apresentação tópicos três pontos lista benefícios", [
        R(0, 0, 1280, 8, "#6633ff", { gradient: g("linear", 90, BR[0], BR[1]) }),
        T("TÍTULO DO SLIDE", 340, 95, 560, 18, "#6633ff", { weight: "700", spacing: 6, align: "left" }),
        T("Três pontos principais", 450, 165, 760, 56, "#0b0d14", { weight: "700", spacing: -1, align: "left" }),
        [0, 1, 2].map(function(k) {
            const x = 80 + k * 380;
            return [rr(x, 260, 340, 340, 28, "#f3f4fb", { shadow: sh(0, 10, 20, "#6633ff", 0.1) }), C(x + 70, 340, 80, "#6633ff", { gradient: g("linear", 135, BR[0], BR[1]) }), T("0" + (k + 1), x + 70, 340, 80, 34, "#ffffff", { weight: "700" }),
                T(["Primeiro ponto", "Segundo ponto", "Terceiro ponto"][k], x + 170, 440, 300, 30, "#0b0d14", { weight: "700", align: "left" }),
                T("Descreva a ideia em\numa ou duas frases\ncurtas e objetivas.", x + 170, 525, 300, 20, "#5b6477", { align: "left", lh: "1.4" })];
        }),
        T("Studio Design  ·  2026", 1100, 670, 300, 14, "#9aa4bf", { align: "right" })
    ]);
    tpl("slide-numeros", "Slide de números", "slides", "Apresentação · 16:9", [1280, 720], "#0b0d14", "slide números métricas resultados indicadores estatísticas kpi", [
        R(0, 0, 1280, 720, "#111522", { gradient: g("linear", 150, "#171a3a", "#0b0d14") }),
        C(1180, 80, 420, "#6633ff", { opacity: 0.25 }), C(80, 700, 320, "#32baff", { opacity: 0.14 }),
        T("NOSSOS RESULTADOS", 340, 100, 560, 18, "#32baff", { weight: "700", spacing: 8, align: "left" }),
        T("O impacto em números", 480, 170, 800, 56, "#ffffff", { weight: "700", spacing: -1, align: "left" }),
        [["+120%", "crescimento anual"], ["48 mil", "clientes atendidos"], ["98%", "satisfação"]].map(function(s, k) {
            const x = 80 + k * 380;
            return [rr(x, 280, 340, 300, 28, "#ffffff", { opacity: 0.06 }), line(x + 40, 330, 60, 5, "#32baff"),
                T(s[0], x + 170, 430, 300, 84, "#ffffff", { weight: "700", spacing: -3 }), T(s[1], x + 170, 520, 300, 24, "#9aa4bf")];
        }),
        T("Fonte: dados internos, 2026", 640, 665, 700, 15, "#6f7894")
    ]);

    // substitui a lista antiga (mesmo array: todos os módulos que o usam enxergam a nova)
    LIBRARY_TEMPLATES.length = 0;
    list.forEach(function(t) { LIBRARY_TEMPLATES.push(t); });
    window.__studioTemplateCount = list.length;

    // =================== galeria ===================
    function renderCards() {
        const grid = document.getElementById("modelsGrid");
        if (!grid) return;
        grid.querySelectorAll(".model-card").forEach(function(c) { c.remove(); });
        LIBRARY_TEMPLATES.forEach(function(template) {
            const card = document.createElement("article");
            card.className = "model-card model-card-lib";
            card.dataset.category = template.category;
            card.dataset.search = template.search;
            const art = document.createElement("div");
            art.className = "model-art model-art-lib";
            art.innerHTML = libraryPreviewSVG(template);
            const info = document.createElement("div");
            info.className = "model-card-info";
            const label = document.createElement("div");
            const title = document.createElement("strong"); title.textContent = template.title;
            const meta = document.createElement("span"); meta.textContent = template.label;
            label.appendChild(title); label.appendChild(meta);
            const button = document.createElement("button");
            button.type = "button"; button.className = "model-use";
            button.dataset.useLibrary = template.id;
            if (template.legacy) button.dataset.useTemplate = template.legacy;
            button.textContent = "Usar modelo →";
            button.addEventListener("click", function() { useLibraryTemplate(template.id); });
            info.appendChild(label); info.appendChild(button);
            card.appendChild(art); card.appendChild(info);
            grid.appendChild(card);
        });
        updateModelsGallery();
    }
    renderLibraryTemplateCards = renderCards;
    renderCards();
    if (window.studioRenderFeatured) window.studioRenderFeatured();



})();
