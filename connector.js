
const EDITOR_URL = new URL(
    "./editor.html",
    window.location.href
).href;

const MESSAGE_TYPE = "ADVANCED_LABELS_SYNC";

function getEntityId(entity) {
    if (typeof entity === "string") return entity;
    if (entity && typeof entity.id === "string") return entity.id;
    return null;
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

async function publishCardData(t) {
    try {
        const context = t.getContext();

        const boardId = getEntityId(context && context.board);
        const cardId = getEntityId(context && context.card);

        if (!boardId || !cardId) return;

        const results = await Promise.all([
            t.get("board", "shared", "advancedLabels", []),
            t.get("card", "shared", "advancedCardLabels", []),
            t.card("id", "shortLink")
        ]);

        const labels = Array.isArray(results[0])
            ? results[0]
            : [];

        const assignedIds = Array.isArray(results[1])
            ? results[1]
            : [];

        const cardInfo = results[2];

        if (!cardInfo || !cardInfo.shortLink) return;

        sendToExtension({
            kind: "card",
            boardId: boardId,
            cardId: cardId,
            shortLink: cardInfo.shortLink,
            labels: labels,
            assignedIds: assignedIds
        });

    } catch (error) {
        console.warn("Advanced Labels card sync error:", error);
    }
}

window.TrelloPowerUp.initialize({

    // GLOBÁLIS CÍMKEKEZELŐ
    "board-buttons": function () {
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
                return t.modal({
                    title: "Advanced Labels – Címkekezelő",
                    url: EDITOR_URL + "?mode=board",
                    fullscreen: true
                });
            }
        }];
    },

    // KÁRTYÁNKÉNTI CÍMKEKEZELŐ
    "card-buttons": function () {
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
    }

});
