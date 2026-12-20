(() => {
    const API = "http://localhost:3000/api/teams";

    const message = document.createElement("H1");
    message.id = "message";
    message.textContent = "Calcule suas jogadas!";

    const inputDiv = document.createElement("DIV");

    function createField(id, labelText, type = "text") {
        const label = document.createElement("LABEL");
        label.id = "label_" + id;
        label.htmlFor = id;
        label.textContent = labelText;

        const input = document.createElement("INPUT");
        input.id = id;
        input.type = type;
        if (type === "number") {
            input.min = "0";
            input.step = "1";
        }

        const wrapper = document.createElement("DIV");
        wrapper.className = "field";          // add this line
        wrapper.append(label, input);
        return { wrapper, input };
    }

    const name1 = createField("inputName", "Digite seu nome (obrigatório): ");
    const cards1 = createField("inputCards1", "Número de cartas do jogador 1: ", "number");
    const name2 = createField("inputTeamMate", "Digite o nome de seu parceiro (opcional): ");
    const cards2 = createField("inputCards2", "Número de cartas do jogador 2: ", "number");
    const clean = createField("inputClean", "Canastras limpas (200 pts cada): ", "number");
    const dirty = createField("inputDirty", "Canastras sujas (100 pts cada): ", "number");

    const buttonTeam = document.createElement("BUTTON");
    buttonTeam.id = "buttonTeam";
    buttonTeam.textContent = "ENVIAR";

    const leaderboardTitle = document.createElement("H2");
    leaderboardTitle.textContent = "Ranking";
    const leaderboard = document.createElement("OL");
    leaderboard.id = "leaderboard";

    // Whole number >= 0, or null if empty/invalid
    function parseCount(input) {
        if (input.value.trim() === "") return null;
        const n = Number(input.value);
        return Number.isInteger(n) && n >= 0 ? n : null;
    }

    async function createTeam() {
        const player1 = name1.input.value.trim();
        const player2 = name2.input.value.trim();

        if (!player1) {
            alert("O nome é obrigatório!");
            return;
        }

        const c1 = parseCount(cards1.input);
        if (c1 === null) {
            alert("Informe o número de cartas do jogador 1 (inteiro, 0 ou mais).");
            return;
        }

        let c2 = null;
        if (player2) {
            c2 = parseCount(cards2.input);
            if (c2 === null) {
                alert("Informe o número de cartas do jogador 2 (inteiro, 0 ou mais).");
                return;
            }
        }

        const cleanCount = parseCount(clean.input);
        const dirtyCount = parseCount(dirty.input);
        if (cleanCount === null || dirtyCount === null) {
            alert("Informe as canastras limpas e sujas (use 0 se não houver).");
            return;
        }

        try {
            const response = await fetch(API, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    player1,
                    player2: player2 || null,
                    cards1: c1,
                    cards2: c2,
                    cleanCanastras: cleanCount,
                    dirtyCanastras: dirtyCount,
                }),
            });

            if (response.status === 409) {
                alert("Esse time já existe!");
                return;
            }
            if (!response.ok) throw new Error("Server error");

            [name1, cards1, name2, cards2, clean, dirty].forEach((f) => (f.input.value = ""));
            await loadLeaderboard();
        } catch (err) {
            console.error("Could not save team:", err);
            alert("Erro ao salvar. Tente novamente.");
        }
    }

    async function loadLeaderboard() {
        try {
            const response = await fetch(API);
            if (!response.ok) throw new Error("Server error");
            const teams = await response.json();

            leaderboard.innerHTML = "";

            if (teams.length === 0) {
                const empty = document.createElement("LI");
                empty.textContent = "Nenhum time ainda.";
                leaderboard.appendChild(empty);
                return;
            }

            teams.forEach((t) => {
                const li = document.createElement("LI");

                const info = document.createElement("DIV");
                info.className = "team";

                const names = document.createElement("STRONG");
                names.textContent = t.player2 ? `${t.player1} & ${t.player2}` : t.player1;

                const details = document.createElement("SPAN");
                details.className = "details";
                const cards = t.player2
                    ? `${t.cards1 ?? "?"} + ${t.cards2 ?? "?"}`
                    : `${t.cards1 ?? "?"}`;
                details.textContent =
                    `${cards} cartas · ${t.cleanCanastras ?? 0} limpas · ${t.dirtyCanastras ?? 0} sujas`;

                info.append(names, details);

                const score = document.createElement("SPAN");
                score.className = "score";
                score.textContent = `${t.score} pts`;

                li.append(info, score);
                leaderboard.appendChild(li);
            });
        } catch (err) {
            console.error("Could not load leaderboard:", err);
            leaderboard.textContent = "Erro ao carregar o ranking.";
        }
    }

    function init() {
        inputDiv.className = "panel form";

        const board = document.createElement("SECTION");
        board.className = "panel";
        board.append(leaderboardTitle, leaderboard);

        const app = document.createElement("MAIN");
        app.className = "app";

        inputDiv.append(
            name1.wrapper, cards1.wrapper,
            name2.wrapper, cards2.wrapper,
            clean.wrapper, dirty.wrapper,
            buttonTeam
        );
        app.append(message, inputDiv, board);
        document.body.append(app);

        buttonTeam.addEventListener("click", createTeam);
        loadLeaderboard();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();