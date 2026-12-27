function Games() {
    const games = document.getElementById("games");

    const gamesTitle = document.createElement("h2");
    gamesTitle.classList.add("title");
    gamesTitle.textContent = "Sprawdź nasze gry";
    games.appendChild(gamesTitle);

    const commingSoon = document.createElement("div");
    commingSoon.classList.add("comming-soon");
    commingSoon.textContent = "PolishInfluencers jest dopiero we wstępnej fazie rozwoju, ta część strony pojawi się w przyszłości...";
    games.appendChild(commingSoon)
}