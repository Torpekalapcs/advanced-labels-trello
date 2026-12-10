
const EDITOR_URL = new URL(
    "./editor.html",
    window.location.href
).href;

const SECTION_URL = "./section.html";

const MESSAGE_TYPE = "ADVANCED_LABELS_SYNC";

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

// Az adott kártya adatait továbbítja a Chrome-bővítménynek.
async function publishCardData(t) {
    try {
        const context = t.getContext();

        if (!context || !context.card || !context.board) {
            return;
        }

        const cardId = context.card;

        const results = await Promise.all([
            t.get("board", "shared", "advancedLabels", []),
            t.get(cardId, "shared", "advancedCardLabels", []),
            t.card("id", "shortLink")
        ]);

        const labels = Array.isArray(results[0])
            ? results[0]
            : [];

        const assignedIds = Array.isArray(results[1])
            ? results[1]
            : [];

        const cardInfo = results[2];

        // Ellenőrizzük, hogy valóban az aktuális kártya adatait kaptuk-e.
        if (
            !cardInfo ||
            cardInfo.id !== cardId ||
            !cardInfo.shortLink
        ) {
            return;
        }

        sendToExtension({
            kind: "card",
            boardId: context.board,
            cardId: cardId,
            shortLink: cardInfo.shortLink,
            labels: labels,
            assignedIds: assignedIds
        });

    } catch (error) {
        console.warn(
            "Advanced Labels card sync error:",
            error
        );
    }
}

window.TrelloPowerUp.initialize({

    // FELSŐ TÁBLAMENÜ
    "board-buttons": function (t) {
        return [{
            text: "Advanced Labels",
            icon: {
                dark: new URL(
                    "./icon-white.svg",
                    window.location.href
                ).href,
                light: new URL(
                    "./icon-black.svg",
                    window.location.href
                ).href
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

    // KÁRTYAGOMB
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

    // A NATÍV BADGE-EK HELYETT A BŐVÍTMÉNY RAJZOLJA A CÍMKÉKET.
    "card-badges": function (t) {
        return publishCardData(t).then(function () {
            return [];
        });
    },

    // MEGNYITOTT KÁRTYA SAJÁT PANELJE
    "card-back-section": function (t) {
        return {
            title: "Advanced Labels",
            icon: new URL(
                "./icon.svg",
                window.location.href
            ).href,
            content: {
                type: "iframe",
                url: t.signUrl(SECTION_URL),
                height: 120
            }
        };
    }

});
