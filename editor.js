
const t = window.TrelloPowerUp.iframe();

const params = new URLSearchParams(window.location.search);
const mode = params.get("mode");

let labels = [];
let assigned = [];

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

function normalizeHex(value) {
    if (typeof value !== "string") {
        return null;
    }

    let color = value.trim();

    if (/^#[0-9a-f]{3}$/i.test(color)) {
        color = "#" +
            color[1] + color[1] +
            color[2] + color[2] +
            color[3] + color[3];
    }

    if (!/^#[0-9a-f]{6}$/i.test(color)) {
        return null;
    }

    return color.toUpperCase();
}

function toHex(color) {
    if (legacyColors[color]) {
        return legacyColors[color].toUpperCase();
    }

    return normalizeHex(color) || "#0079BF";
}

function sendToExtension(payload) {
    try {
        window.top.postMessage(
            {
                type: MESSAGE_TYPE,
                payload: payload
            },
            "https://trello.com"
        );
    } catch (error) {
        console.warn("Advanced Labels bridge error:", error);
    }
}

// Globális címkelista továbbítása.
function publishBoardState() {
    const context = t.getContext();

    if (!context || !context.board) {
        return;
    }

    sendToExtension({
        kind: "board",
        boardId: context.board,
        labels: labels
    });
}

// Kártyánkénti hozzárendelések továbbítása.
async function publishCardState() {
    try {
        const context = t.getContext();

        if (!context || !context.card || !context.board) {
            return;
        }

        const cardInfo = await t.card("id", "shortLink");

        if (
            !cardInfo ||
            cardInfo.id !== context.card ||
            !cardInfo.shortLink
        ) {
            return;
        }

        sendToExtension({
            kind: "card",
            boardId: context.board,
            cardId: context.card,
            shortLink: cardInfo.shortLink,
            labels: labels,
            assignedIds: assigned
        });

    } catch (error) {
        console.warn("Card publishing error:", error);
    }
}

function saveLabels() {
    return t.set(
        "board",
        "shared",
        "advancedLabels",
        labels
    );
}

function saveAssigned() {
    return t.set(
        "card",
        "shared",
        "advancedCardLabels",
        assigned
    );
}

function moveItem(array, index, direction) {
    const target = index + direction;

    if (target < 0 || target >= array.length) {
        return false;
    }

    [array[index], array[target]] =
        [array[target], array[index]];

    return true;
}

// ========================================
// GLOBÁLIS CÍMKÉK MEGJELENÍTÉSE
// ========================================

function renderBoardLabels() {
    labelList.replaceChildren();

    labels.forEach(function (label, index) {
        const row = document.createElement("div");
        row.className = "label-row";

        const color = document.createElement("span");
        color.className = "color-dot";
        color.style.backgroundColor = label.color;

        const name = document.createElement("span");
        name.className = "label-name";
        name.textContent = label.name;

        const up = document.createElement("button");
        up.textContent = "↑";
        up.title = "Mozgatás felfelé";
        up.disabled = index === 0;

        up.addEventListener("click", async function () {
            const previous = [...labels];

            moveItem(labels, index, -1);

            try {
                await saveLabels();
                publishBoardState();
                renderBoardLabels();
                setStatus("Sorrend mentve.");

            } catch (error) {
                labels = previous;
                renderBoardLabels();
                setStatus("Mentési hiba: " + error.message);
            }
        });

        const down = document.createElement("button");
        down.textContent = "↓";
        down.title = "Mozgatás lefelé";
        down.disabled = index === labels.length - 1;

        down.addEventListener("click", async function () {
            const previous = [...labels];

            moveItem(labels, index, 1);

            try {
                await saveLabels();
                publishBoardState();
                renderBoardLabels();
                setStatus("Sorrend mentve.");

            } catch (error) {
                labels = previous;
                renderBoardLabels();
                setStatus("Mentési hiba: " + error.message);
            }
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
                "Új HEX-szín (például #FF5733):",
                toHex(label.color)
            );

            if (newColor === null) return;

            const cleanColor = normalizeHex(newColor);

            if (!cleanColor) {
                alert("Érvénytelen HEX-színkód.");
                return;
            }

            const oldName = label.name;
            const oldColor = label.color;

            label.name = cleanName;
            label.color = cleanColor;

            try {
                await saveLabels();
                publishBoardState();
                renderBoardLabels();
                setStatus("Címke módosítva.");

            } catch (error) {
                label.name = oldName;
                label.color = oldColor;
                renderBoardLabels();
                setStatus("Mentési hiba: " + error.message);
            }
        });

        const remove = document.createElement("button");
        remove.textContent = "Törlés";

        remove.addEventListener("click", async function () {
            if (!confirm("Biztosan törlöd ezt a címkét?")) {
                return;
            }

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

        row.append(color, name, up, down, edit, remove);
        labelList.appendChild(row);
    });
}

// ========================================
// ÚJ GLOBÁLIS CÍMKE
// ========================================

async function addNewLabel() {
    const nameInput = document.getElementById("newName");
    const colorInput = document.getElementById("newColor");

    const name = nameInput.value.trim();
    const color = normalizeHex(colorInput.value);

    if (!name) {
        setStatus("Adj meg egy címkenevet!");
        return;
    }

    if (!color) {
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
        color: color
    };

    labels.push(newLabel);

    try {
        await saveLabels();

        publishBoardState();

        nameInput.value = "";

        renderBoardLabels();
        setStatus("Új címke létrehozva.");

    } catch (error) {
        labels = labels.filter(function (item) {
            return item.id !== newLabel.id;
        });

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
                assigned = assigned.filter(function (id) {
                    return id !== label.id;
                });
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

        const color = document.createElement("span");
        color.className = "color-dot";
        color.style.backgroundColor = label.color;

        const name = document.createElement("span");
        name.className = "label-name";
        name.textContent = label.name;

        row.append(checkbox, color, name);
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

        if (mode === "board") {
            document.getElementById("pageTitle").textContent =
                "Címkekezelő";

            boardEditor.hidden = false;

            document.getElementById("addLabel")
                .addEventListener("click", addNewLabel);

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
