
const EDITOR_URL = "./editor.html";

window.TrelloPowerUp.initialize({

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

    "card-badges": function (t) {
        return Promise.all([
            t.get("board", "shared", "advancedLabels", []),
            t.get("card", "shared", "advancedCardLabels", [])
        ]).then(function (results) {

            const definitions = results[0] || [];
            const assignedIds = results[1] || [];

            return assignedIds
                .map(function (id) {
                    return definitions.find(function (label) {
                        return label.id === id;
                    });
                })
                .filter(Boolean)
                .map(function (label) {
                    return {
                        text: label.name,
                        color: label.color
                    };
                });
        });
    }

});
