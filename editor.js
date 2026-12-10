
const t = window.TrelloPowerUp.iframe();

const params = new URLSearchParams(window.location.search);
const mode = params.get("mode");

let labels = [];
let assigned = [];
let draggedLabelId = null;

const boardEditor = document.getElementById("boardEditor");
const cardEditor = document.getElementById("cardEditor");
const labelList = document.getElementById("labelList");
const cardLabelList = document.getElementById("cardLabelList");
const status = document.getElementById("status");

const MESSAGE_TYPE = "ADVANCED_LABELS_SYNC";

const legacyColors = {
    red: "#eb5a46",
    orange: "#ff9f1a",
    yellow: "#f2d600",
    green: "#61bd4f",
    lime: "#94c748",
    blue: "#0079bf",
    sky: "#00c2e0",
    purple: "#c377e0",
    pink: "#ff78cb",
    "light-gray": "#bfc4ce"
};

function setStatus(message) {
    status.textContent = message;
}

function createId() {
    return "label-" + Date.now() + "-" +
        Math.random().toString(36).slice(2, 8);
}

function getEntityId(entity) {
    if (typeof entity === "string") return entity;
    if (entity && typeof entity.id === "string") return entity.id;
    return null;
}

function normalizeHex(value) {
    if (typeof value !== "string") return null;

    let color = value.trim();

    if (/^#[0-9a-f]{3}$/i.test(color)) {
        color = "#" +
            color[1] + color[1] +
            color[2] + color[2] +
            color[3] + color[3];
    }

    if (!/^#[0-9a-f]{6}$/i.test(color)) return null;

    return color.toUpperCase();
}

function toHex(color) {
    if (legacyColors[color]) {
        return legacyColors[color].toUpperCase();
    }

    return normalizeHex(color) || "#0079BF";
}

function getContrastTextColor(backgroundColor) {
    const hex = toHex(backgroundColor);

    const r = parseInt(hex.substring(1, 3), 16);
    const g = parseInt(hex.substring(3, 5), 16);
    const b = parseInt(hex.substring(5, 7), 16);

    const luminance = 0.299 * r + 0.587 * g + 0.114 * b;

    return luminance > 155 ? "#172B4D" : "#FFFFFF";
}

function getLabelTextColor(label) {
    return normalizeHex(label.textColor) ||
        getContrastTextColor(label.color);
}

function sendToExtension(payload) {
    try {
        window.top.postMessage({
            type: MESSAGE_TYPE,
            payload: payload
        }, "https://trello.com");
    } catch (error) {
        console.warn("Advanced Labels bridge error:", error);
    }
}

function getContextIds() {
    const context = t.getContext();

    return {
        boardId: getEntityId(context && context.board),
        cardId: getEntityId(context && context.card)
    };
}

function publishBoardState() {
    const ids = getContextIds();

    if (!ids.boardId) return;

    sendToExtension({
        kind: "board",
        boardId: ids.boardId,
        labels: labels
    });
}

async function publishCardState() {
    try {
        const ids = getContextIds();

        if (!ids.boardId || !ids.cardId) return;

        const cardInfo = await t.card("id", "shortLink");

        if (!cardInfo || !cardInfo.shortLink) return;

        sendToExtension({
            kind: "card",
            boardId: ids.boardId,
            cardId: ids.cardId,
            shortLink: cardInfo.shortLink,
            labels: labels,
            assignedIds: assigned
        });
    } catch (error) {
        console.warn("Card publishing error:", error);
    }
}

function saveLabels() {
    return t.set("board", "shared", "advancedLabels", labels);
}

function saveAssigned() {
    return t.set("card", "shared", "advancedCardLabels", assigned);
}

function moveItem(array, index, direction) {
    const target = index + direction;

    if (target < 0 || target >= array.length) return false;

    [array[index], array[target]] =
        [array[target], array[index]];

    return true;
}

async function saveNewOrder(previous) {
    try {
        await saveLabels();
        publishBoardState();
        renderBoardLabels();
        setStatus("Új sorrend mentve.");
    } catch (error) {
        labels = previous;
        renderBoardLabels();
        setStatus("Mentési hiba: " + error.message);
    }
}

// ========================================
// ÚJ CÍMKE ELŐNÉZETE
// ========================================

function updateNewLabelPreview() {
    const nameInput = document.getElementById("newName");
    const colorInput = document.getElementById("newColor");
    const textColorInput = document.getElementById("newTextColor");
    const preview = document.getElementById("newLabelPreview");

    if (!nameInput || !colorInput || !textColorInput || !preview) {
        return;
    }

    preview.textContent = nameInput.value.trim() || "Címke előnézete";
    preview.style.backgroundColor = colorInput.value;
    preview.style.color = textColorInput.value;
}

// ========================================
// GLOBÁLIS CÍMKÉK
// ========================================

function renderBoardLabels() {
    labelList.replaceChildren();

    labels.forEach(function (label, index) {
        const row = document.createElement("div");
        row.className = "label-row";
        row.draggable = true;
        row.dataset.labelId = label.id;
        row.title = "Húzd a címkét a kívánt helyre az átrendezéshez.";

        const dragHandle = document.createElement("span");
        dragHandle.className = "label-drag-handle";
        dragHandle.textContent = "⠿";
        dragHandle.title = "Húzás az átrendezéshez";

        const preview = document.createElement("span");
        preview.className = "advanced-label-preview";
        preview.textContent = label.name;
        preview.style.backgroundColor = toHex(label.color);
        preview.style.color = getLabelTextColor(label);

        const up = document.createElement("button");
        up.textContent = "↑";
        up.title = "Mozgatás felfelé";
        up.disabled = index === 0;

        up.addEventListener("click", async function () {
            const previous = [...labels];
            moveItem(labels, index, -1);
            await saveNewOrder(previous);
        });

        const down = document.createElement("button");
        down.textContent = "↓";
        down.title = "Mozgatás lefelé";
        down.disabled = index === labels.length - 1;

        down.addEventListener("click", async function () {
            const previous = [...labels];
            moveItem(labels, index, 1);
            await saveNewOrder(previous);
        });

        const edit = document.createElement("button");
        edit.textContent = "Szerkesztés";

        edit.addEventListener("click", async function () {
            const newName = prompt("Új címkenév:", label.name);
            if (newName === null) return;

            const cleanName = newName.trim();

            if (!cleanName) {
                alert("A címke neve nem lehet üres.");
                return;
            }

            const duplicate = labels.some(function (item) {
                return item.id !== label.id &&
                    item.name.toLowerCase() === cleanName.toLowerCase();
            });

            if (duplicate) {
                alert("Már létezik ilyen címke.");
                return;
            }

            const newColor = prompt(
                "Új háttérszín HEX-kódja:",
                toHex(label.color)
            );

            if (newColor === null) return;

            const cleanColor = normalizeHex(newColor);

            if (!cleanColor) {
                alert("Érvénytelen háttérszínkód.");
                return;
            }

            const newTextColor = prompt(
                "Új betűszín HEX-kódja:",
                getLabelTextColor(label)
            );

            if (newTextColor === null) return;

            const cleanTextColor = normalizeHex(newTextColor);

            if (!cleanTextColor) {
                alert("Érvénytelen betűszínkód.");
                return;
            }

            const oldLabel = { ...label };

            label.name = cleanName;
            label.color = cleanColor;
            label.textColor = cleanTextColor;

            try {
                await saveLabels();
                publishBoardState();
                renderBoardLabels();
                setStatus("Címke módosítva.");
            } catch (error) {
                Object.assign(label, oldLabel);
                renderBoardLabels();
                setStatus("Mentési hiba: " + error.message);
            }
        });

        const remove = document.createElement("button");
        remove.textContent = "Törlés";

        remove.addEventListener("click", async function () {
            if (!confirm("Biztosan törlöd ezt a címkét?")) return;

            const previous = [...labels];

            labels = labels.filter(function (item) {
                return item.id !== label.id;
            });

            try {
                await saveLabels();
                publishBoardState();
                renderBoardLabels();
                setStatus("Címke törölve.");
            } catch (error) {
                labels = previous;
                renderBoardLabels();
                setStatus("Mentési hiba: " + error.message);
            }
        });

        row.addEventListener("dragstart", function (event) {
            draggedLabelId = label.id;
            row.classList.add("dragging");

            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData("text/plain", label.id);
        });

        row.addEventListener("dragend", function () {
            draggedLabelId = null;

            document.querySelectorAll(".label-row").forEach(function (item) {
                item.classList.remove("dragging", "drag-over");
            });
        });

        row.addEventListener("dragover", function (event) {
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";

            if (label.id !== draggedLabelId) {
                row.classList.add("drag-over");
            }
        });

        row.addEventListener("dragleave", function () {
            row.classList.remove("drag-over");
        });

        row.addEventListener("drop", async function (event) {
            event.preventDefault();
            row.classList.remove("drag-over");

            const sourceId =
                draggedLabelId ||
                event.dataTransfer.getData("text/plain");

            const targetId = label.id;

            if (!sourceId || sourceId === targetId) return;

            const previous = [...labels];

            const fromIndex = labels.findIndex(
                item => item.id === sourceId
            );

            const toIndex = labels.findIndex(
                item => item.id === targetId
            );

            if (fromIndex < 0 || toIndex < 0) return;

            const moved = labels.splice(fromIndex, 1)[0];
            labels.splice(toIndex, 0, moved);

            draggedLabelId = null;

            await saveNewOrder(previous);
        });

        row.append(dragHandle, preview, up, down, edit, remove);
        labelList.appendChild(row);
    });
}

// ========================================
// ÚJ GLOBÁLIS CÍMKE
// ========================================

async function addNewLabel() {
    const nameInput = document.getElementById("newName");
    const colorInput = document.getElementById("newColor");
    const textColorInput = document.getElementById("newTextColor");

    const name = nameInput.value.trim();
    const color = normalizeHex(colorInput.value);
    const textColor = normalizeHex(textColorInput.value);

    if (!name) {
        setStatus("Adj meg egy címkenevet!");
        return;
    }

    if (!color || !textColor) {
        setStatus("Érvénytelen szín.");
        return;
    }

    const duplicate = labels.some(function (item) {
        return item.name.toLowerCase() === name.toLowerCase();
    });

    if (duplicate) {
        setStatus("Már létezik ilyen címke.");
        return;
    }

    const newLabel = {
        id: createId(),
        name: name,
        color: color,
        textColor: textColor
    };

    labels.push(newLabel);

    try {
        await saveLabels();
        publishBoardState();

        nameInput.value = "";

        renderBoardLabels();
        updateNewLabelPreview();
        setStatus("Új címke létrehozva.");
    } catch (error) {
        labels = labels.filter(item => item.id !== newLabel.id);
        setStatus("Mentési hiba: " + error.message);
    }
}

// ========================================
// KÁRTYÁNKÉNTI HOZZÁRENDELÉS
// ========================================

function renderCardLabels() {
    cardLabelList.replaceChildren();

    labels.forEach(function (label) {
        const row = document.createElement("label");
        row.className = "card-label-row";

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = assigned.includes(label.id);

        checkbox.addEventListener("change", async function () {
            const previous = [...assigned];

            if (checkbox.checked) {
                if (!assigned.includes(label.id)) {
                    assigned.push(label.id);
                }
            } else {
                assigned = assigned.filter(id => id !== label.id);
            }

            try {
                await saveAssigned();
                await publishCardState();
                setStatus("Címkék mentve.");
            } catch (error) {
                assigned = previous;
                checkbox.checked = !checkbox.checked;
                setStatus("Mentési hiba: " + error.message);
            }
        });

        const preview = document.createElement("span");
        preview.className = "advanced-label-preview";
        preview.textContent = label.name;
        preview.style.backgroundColor = toHex(label.color);
        preview.style.color = getLabelTextColor(label);

        row.append(checkbox, preview);
        cardLabelList.appendChild(row);
    });
}

// ========================================
// INDÍTÁS
// ========================================

async function initialize() {
    try {
        labels = await t.get(
            "board",
            "shared",
            "advancedLabels",
            []
        ) || [];

        // Régi címkék kompatibilitása
        labels = labels.map(function (label) {
            return {
                ...label,
                color: toHex(label.color),
                textColor: normalizeHex(label.textColor) ||
                    getContrastTextColor(label.color)
            };
        });

        if (mode === "board") {
            document.getElementById("pageTitle").textContent =
                "Címkekezelő";

            boardEditor.hidden = false;

            document.getElementById("addLabel")
                .addEventListener("click", addNewLabel);

            const nameInput = document.getElementById("newName");
            const colorInput = document.getElementById("newColor");
            const textColorInput = document.getElementById("newTextColor");

            [nameInput, colorInput, textColorInput].forEach(function (input) {
                input.addEventListener("input", updateNewLabelPreview);
            });

            updateNewLabelPreview();
            renderBoardLabels();
            publishBoardState();

        } else if (mode === "card") {
            document.getElementById("pageTitle").textContent =
                "Kártya címkéi";

            cardEditor.hidden = false;

            assigned = await t.get(
                "card",
                "shared",
                "advancedCardLabels",
                []
            ) || [];

            renderCardLabels();
            await publishCardState();

        } else {
            setStatus("Ismeretlen szerkesztési mód.");
        }

    } catch (error) {
        setStatus("Hiba a betöltéskor: " + error.message);
    }
}

initialize();
