function Catalogs() {
    const catalogs = document.getElementById("catalogs");
    
    const catalogsTitle = document.createElement("h2");
    catalogsTitle.classList.add("title");
    catalogsTitle.textContent = "Sprawdź nasze Fap Foldery";
    catalogs.appendChild(catalogsTitle);

    const commingSoon = document.createElement("div");
    commingSoon.classList.add("comming-soon");
    commingSoon.textContent = "PolishInfluencers jest dopiero we wstępnej fazie rozwoju, ta część strony pojawi się w przyszłości...";
    catalogs.appendChild(commingSoon)
}