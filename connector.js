
const EDITOR_URL = new URL(
    "./editor.html",
    window.location.href
).href;

// A globális címkelista sorrendjét használjuk.
// A kártya csak azt határozza meg, mely címkék legyenek láthatók.
function getOrderedCardLabels(definitions, assignedIds) {
    const assignedSet = new Set(assignedIds || []);

    return (definitions || []).filter(function (label) {
        return assignedSet.has(label.id);
    });
}

// A címkék adatainak lekérése és rendezése.
function loadCardLabels(t) {
    return Promise.all([
        t.get("board", "shared", "advancedLabels", []),
        t.get("card", "shared", "advancedCardLabels", [])
    ]).then(function (results) {
        const definitions = results[0] || [];
        const assignedIds = results[1] || [];

        return getOrderedCardLabels(
            definitions,
            assignedIds
        );
    });
}

window.TrelloPowerUp.initialize({

    // ====================================
    // TÁBLA GOMB
    // ====================================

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

    // ====================================
    // KÁRTYA GOMB
    // ====================================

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

    // ====================================
    // KÁRTYA ELŐLAPJÁN MEGJELENŐ CÍMKÉK
    // ====================================

    "card-badges": function (t) {
        return loadCardLabels(t).then(function (labels) {
            return labels.map(function (label) {
                return {
                    text: label.name,
                    color: label.color
                };
            });
        });
    },

    // ====================================
    // MEGNYITOTT KÁRTYÁN MEGJELENŐ CÍMKÉK
    // ====================================

    "card-detail-badges": function (t) {
        return loadCardLabels(t).then(function (labels) {
            return labels.map(function (label) {
                return {
                    title: "Advanced Labels",
                    text: label.name,
                    color: label.color
                };
            });
        });
    }

});
