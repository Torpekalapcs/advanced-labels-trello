
const t = window.TrelloPowerUp.iframe();

const params = new URLSearchParams(window.location.search);
const mode = params.get("mode");

let labels = [];
let assigned = [];

const colors = [
    "red", "orange", "yellow", "green", "lime",
    "blue", "sky", "purple", "pink", "light-gray"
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
    return t.set("board", "shared", "advancedLabels", labels);
}

function saveAssigned() {
    return t.set("card", "shared", "advancedCardLabels", assigned);
}

function moveItem(array, index, direction) {
    const target = index + direction;

    if (target < 0 || target >= array.length) {
        return;
    }

    [array[index], array[target]] =
        [array[target], array[index]];
}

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

        const up = document.createElement("button");
        up.textContent = "↑";
        up.title = "Mozgatás felfelé";
        up.disabled = index === 0;

        up.addEventListener("click", async function () {
            moveItem(labels, index, -1);
            await saveLabels();
            renderBoardLabels();
        });

        const down = document.createElement("button");
        down.textContent = "↓";
        down.title = "Mozgatás lefelé";
        down.disabled = index === labels.length - 1;

        down.addEventListener("click", async function () {
            moveItem(labels, index, 1);
            await saveLabels();
            renderBoardLabels();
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

            label.name = cleanName;

            const newColor = prompt(
                "Szín: " + colors.join(", "),
                label.color
            );

            if (newColor !== null) {
                if (!colors.includes(newColor)) {
                    alert("Nem támogatott szín.");
                    return;
                }
                label.color = newColor;
            }

            try {
                await saveLabels();
                renderBoardLabels();
                setStatus("Címke módosítva.");
            } catch (error) {
                setStatus("Mentési hiba: " + error.message);
            }
        });

        const remove = document.createElement("button");
        remove.textContent = "Törlés";

        remove.addEventListener("click", async function () {
            if (!confirm("Biztosan törlöd ezt a címkét?")) {
                return;
            }

            labels = labels.filter(function (item) {
                return item.id !== label.id;
            });

            try {
                await saveLabels();
                renderBoardLabels();
                setStatus("Címke törölve.");
            } catch (error) {
                setStatus("Mentési hiba: " + error.message);
            }
        });

        row.append(color, name, up, down, edit, remove);
        labelList.appendChild(row);
    });
}


function renderCardLabels() {
    cardLabelList.replaceChildren();

    const orderedLabels = assigned
        .map(function (id) {
            return labels.find(function (label) {
                return label.id === id;
            });
        })
        .filter(Boolean);

    orderedLabels.forEach(function (label, index) {
        const row = document.createElement("div");
        row.className = "card-label-row";

        const color = document.createElement("span");
        color.className = "color-dot " + label.color;

        const name = document.createElement("span");
        name.className = "label-name";
        name.textContent = label.name;

        const up = document.createElement("button");
        up.textContent = "↑";
        up.disabled = index === 0;

        up.addEventListener("click", async function () {
            moveItem(assigned, index, -1);
            await saveAssigned();
            renderCardLabels();
        });

        const down = document.createElement("button");
        down.textContent = "↓";
        down.disabled = index === orderedLabels.length - 1;

        down.addEventListener("click", async function () {
            moveItem(assigned, index, 1);
            await saveAssigned();
            renderCardLabels();
        });

        row.append(color, name, up, down);
        cardLabelList.appendChild(row);
    });

    const divider = document.createElement("hr");
    cardLabelList.appendChild(divider);

    const availableTitle = document.createElement("h3");
    availableTitle.textContent = "Hozzáadható címkék";
    cardLabelList.appendChild(availableTitle);

    labels.filter(function (label) {
        return !assigned.includes(label.id);
    }).forEach(function (label) {
        const row = document.createElement("label");
        row.className = "card-label-row";

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";

        checkbox.addEventListener("change", async function () {
            assigned.push(label.id);

            try {
                await saveAssigned();
                renderCardLabels();
                setStatus("Címke hozzáadva.");
            } catch (error) {
                assigned = assigned.filter(id => id !== label.id);
                renderCardLabels();
                setStatus("Mentési hiba: " + error.message);
            }
        });

        const color = document.createElement("span");
        color.className = "color-dot " + label.color;

        const name = document.createElement("span");
        name.textContent = label.name;

        row.append(checkbox, color, name);
        cardLabelList.appendChild(row);
    });
}

async function initialize() {
    try {
        labels = await t.get(
            "board", "shared", "advancedLabels", []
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

                    if (labels.some(function (item) {
                        return item.name.toLowerCase() === name.toLowerCase();
                    })) {
                        setStatus("Már létezik ilyen címke.");
                        return;
                    }

                    labels.push({
                        id: createId(),
                        name: name,
                        color: color
                    });

                    try {
                        await saveLabels();

                        document.getElementById("newName").value = "";
                        renderBoardLabels();
                        setStatus("Új címke létrehozva.");
                    } catch (error) {
                        labels.pop();
                        setStatus("Mentési hiba: " + error.message);
                    }
                });

            renderBoardLabels();

        } else if (mode === "card") {
            document.getElementById("pageTitle").textContent =
                "Kártya címkéi";

            cardEditor.hidden = false;

            assigned = await t.get(
                "card", "shared", "advancedCardLabels", []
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
