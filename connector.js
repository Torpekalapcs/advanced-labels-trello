
const EDITOR_URL = new URL(
    "./editor.html",
    window.location.href
).href;

const REFRESH_SECONDS = 10;

// Betölti a globális címkéket és az adott kártyához rendelt azonosítókat.
async function loadCardLabels(t) {
    const results = await Promise.all([
        t.get("board", "shared", "advancedLabels", []),
        t.get("card", "shared", "advancedCardLabels", [])
    ]);

    const definitions = Array.isArray(results[0]) ? results[0] : [];
    const assignedIds = Array.isArray(results[1]) ? results[1] : [];

    const assignedSet = new Set(assignedIds);

    // A globális lista sorrendje határozza meg a megjelenítést.
    return definitions.filter(function (label) {
        return assignedSet.has(label.id);
    });
}

// Dinamikus jelvény készítése.
// Minden frissítéskor újra lekéri az aktuális címkeadatokat.
function createDynamicBadge(t, index, detail) {
    return {
        dynamic: async function () {
            const labels = await loadCardLabels(t);
            const label = labels[index];

            if (!label) {
                return {
                    title: detail ? "Advanced Labels" : undefined,
                    text: "",
                    color: "light-gray",
                    refresh: REFRESH_SECONDS
                };
            }

            const badge = {
                text: label.name || "",
                color: label.color || "light-gray",
                refresh: REFRESH_SECONDS
            };

            if (detail) {
                badge.title = "Advanced Labels";
            }

            return badge;
        }
    };
}

window.TrelloPowerUp.initialize({

    // TÁBLA GOMB
    "board-buttons": function (t) {
        return [{
            text: "Advanced Labels",
            callback: function (t) {
                return t.popup({
                    title: "Advanced Labels",
                    url: EDITOR_URL + "?mode=board",
                    height: 600
                });
            }
        }];
    },

    // KÁRTYA GOMB
    "card-buttons": function (t) {
        return [{
            text: "Címkék szerkesztése",
            callback: function (t) {
                return t.popup({
                    title: "Kártya címkéi",
                    url: EDITOR_URL + "?mode=card",
                    height: 500
                });
            }
        }];
    },

    // KÁRTYA ELŐLAPJA
    "card-badges": async function (t) {
        const labels = await loadCardLabels(t);

        return labels.map(function (label, index) {
            return createDynamicBadge(t, index, false);
        });
    },

    // MEGNYITOTT KÁRTYA
    "card-detail-badges": async function (t) {
        const labels = await loadCardLabels(t);

        return labels.map(function (label, index) {
            return createDynamicBadge(t, index, true);
        });
    }

});
