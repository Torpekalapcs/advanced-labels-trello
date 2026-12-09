
const t = window.TrelloPowerUp.iframe();

const params = new URLSearchParams(window.location.search);
const mode = params.get("mode");

let labels = [];
let assigned = [];

const colors = [
    "red",
    "orange",
    "yellow",
    "green",
    "lime",
    "blue",
    "sky",
    "purple",
    "pink",
    "light-gray"
];

const boardEditor = document.getElementById("boardEditor");
const cardEditor = document.getElementById("cardEditor");
const labelList = document.getElementById("labelList");
const cardLabelList = document.getElementById("cardLabelList");
const status = document.getElementById("status");

function setStatus(message) {
    status.textContent = message;
}

function createId() {
    return "label-" + Date.now() + "-" +
        Math.random().toString(36).slice(2, 8);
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
        return;
    }

    [array[index], array[target]] =
        [array[target], array[index]];
}

// ========================================
// GLOBÁLIS CÍMKÉK KEZELÉSE
// ========================================

function renderBoardLabels() {
    labelList.replaceChildren();

    labels.forEach(function (label, index) {

        const row = document.createElement("div");
        row.className = "label-row";

        const color = document.createElement("span");
        color.className = "color-dot " + label.color;

        const name = document.createElement("span");
        name.className = "label-name";
        name.textContent = label.name;

        // FELFELÉ MOZGATÁS

        const up = document.createElement("button");
        up.textContent = "↑";
        up.title = "Mozgatás felfelé";
        up.disabled = index === 0;

        up.addEventListener("click", async function () {
            moveItem(labels, index, -1);

            try {
                await saveLabels();
                renderBoardLabels();
                setStatus("Sorrend mentve.");
            } catch (error) {
                moveItem(labels, index - 1, 1);
                setStatus("Mentési hiba: " + error.message);
            }
        });

        // LEFELÉ MOZGATÁS

        const down = document.createElement("button");
        down.textContent = "↓";
        down.title = "Mozgatás lefelé";
        down.disabled = index === labels.length - 1;

        down.addEventListener("click", async function () {
            moveItem(labels, index, 1);

            try {
                await saveLabels();
                renderBoardLabels();
                setStatus("Sorrend mentve.");
            } catch (error) {
                moveItem(labels, index + 1, -1);
                setStatus("Mentési hiba: " + error.message);
            }
        });

        // SZERKESZTÉS

        const edit = document.createElement("button");
        edit.textContent = "Szerkesztés";

        edit.addEventListener("click", async function () {

            const newName = prompt(
                "Új címkenév:",
                label.name
            );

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
                "Szín: " + colors.join(", "),
                label.color
            );

            if (newColor === null) return;

            if (!colors.includes(newColor)) {
                alert("Nem támogatott szín.");
                return;
            }

            const previousName = label.name;
            const previousColor = label.color;

            label.name = cleanName;
            label.color = newColor;

            try {
                await saveLabels();
                renderBoardLabels();
                setStatus("Címke módosítva.");
            } catch (error) {
                label.name = previousName;
                label.color = previousColor;
                setStatus("Mentési hiba: " + error.message);
            }
        });

        // TÖRLÉS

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
                renderBoardLabels();
                setStatus("Címke törölve.");
            } catch (error) {
                labels = previous;
                renderBoardLabels();
                setStatus("Mentési hiba: " + error.message);
            }
        });

        row.append(
            color,
            name,
            up,
            down,
            edit,
            remove
        );

        labelList.appendChild(row);
    });
}

// ========================================
// KÁRTYÁNKÉNTI CÍMKE HOZZÁRENDELÉS
// ========================================

function renderCardLabels() {

    cardLabelList.replaceChildren();

    // A globális címkelista sorrendjét követjük.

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
                setStatus("Címkék mentve.");
            } catch (error) {
                assigned = previous;
                checkbox.checked = !checkbox.checked;
                setStatus("Mentési hiba: " + error.message);
            }
        });

        const color = document.createElement("span");
        color.className = "color-dot " + label.color;

        const name = document.createElement("span");
        name.className = "label-name";
        name.textContent = label.name;

        row.append(
            checkbox,
            color,
            name
        );

        cardLabelList.appendChild(row);
    });
}

// ========================================
// PROGRAM INDÍTÁSA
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
                .addEventListener("click", async function () {

                    const name = document.getElementById("newName")
                        .value.trim();

                    const color = document.getElementById("newColor")
                        .value;

                    if (!name) {
                        setStatus("Adj meg egy címkenevet!");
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

                        document.getElementById("newName").value = "";

                        renderBoardLabels();

                        setStatus("Új címke létrehozva.");

                    } catch (error) {

                        labels = labels.filter(function (item) {
                            return item.id !== newLabel.id;
                        });

                        setStatus("Mentési hiba: " + error.message);
                    }

                });

            renderBoardLabels();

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

        } else {

            setStatus("Ismeretlen szerkesztési mód.");

        }

    } catch (error) {

        setStatus("Hiba a betöltéskor: " + error.message);

    }
}

initialize();
