import getInfluencers from "../../scripts/Database/influencers.js";

async function Influencers() {
    const influencers = document.getElementById("influencers");
    
    const influencersTitle = document.createElement("h2");
    influencersTitle.classList.add("title");
    influencersTitle.textContent = "Zobacz wszystkie dostępne influencerki";
    influencers.appendChild(influencersTitle);

    const influencerDescription = document.createElement("p");
    influencerDescription.classList.add("description");
    influencerDescription.textContent = "Przeglądaj starannie przygotowane profile polskich influencerek, aktorek i celebrytek.";
    influencers.appendChild(influencerDescription);
    
    const influencersGrid = document.createElement("div");
    influencersGrid.classList.add("influencers-grid");
    const data = await getInfluencers();

    data.forEach(influencer => {
        const influencerTile = document.createElement("a");
        influencerTile.classList.add("influencer-tile");
        influencerTile.href = `./influencer.html?nickname=${encodeURIComponent(influencer.nickname)}`;
        influencerTile.innerHTML = `
            <img src="${influencer.profile}" alt="avatar" class="avatar">
            <div class="column">
                <span class="name">${influencer.name}</span>
                <span class="nickname">@${influencer.nickname}</span>
            </div>
        `;

        influencersGrid.appendChild(influencerTile);
    });

    influencers.appendChild(influencersGrid);
}

export default Influencers;