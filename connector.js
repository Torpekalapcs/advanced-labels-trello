
const EDITOR_URL = new URL(
    "./editor.html",
    window.location.href
).href;

const SECTION_URL = "./section.html";

const REFRESH_SECONDS = 10;

async function loadCardLabels(t) {
    const results = await Promise.all([
        t.get("board", "shared", "advancedLabels", []),
        t.get("card", "shared", "advancedCardLabels", [])
    ]);

    const definitions = Array.isArray(results[0]) ? results[0] : [];
    const assignedIds = Array.isArray(results[1]) ? results[1] : [];

    const assignedSet = new Set(assignedIds);

    // A globális címkelista sorrendje érvényesül.
    return definitions.filter(function (label) {
        return assignedSet.has(label.id);
    });
}

window.TrelloPowerUp.initialize({

    // TÁBLA GOMB
    

"board-buttons": function (t) {
    return [{
        text: "Advanced Labels",
        icon: {
            dark: new URL("./icon-white.svg", window.location.href).href,
            light: new URL("./icon-black.svg", window.location.href).href
        },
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

        return labels.map(function (label) {
            return {
                text: label.name,
                color: label.color
            };
        });
    },

    // MEGNYITOTT KÁRTYA - KÜLÖN PANEL
    "card-back-section": function (t) {
        return {
            title: "Advanced Labels",
            icon: new URL("./icon.svg", window.location.href).href,
            content: {
                type: "iframe",
                url: t.signUrl(SECTION_URL),
                height: 120
            }
        };
    }

});
