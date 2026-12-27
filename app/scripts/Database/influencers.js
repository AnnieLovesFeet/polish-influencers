async function getInfluencers() {
    const databaseUrl = new URL("../../../database/influencers.json", import.meta.url);
    const response = await fetch(databaseUrl);
    const data = await response.json();
    const resolveAsset = path => path ? new URL(path, databaseUrl).href : null;

    return data.influencers.map(influencer => ({
        ...influencer,
        profile: resolveAsset(influencer.profile),
        banner: resolveAsset(influencer.banner),
        pictures: Array.isArray(influencer.pictures)
            ? influencer.pictures.map(resolveAsset)
            : [],
        ai: Array.isArray(influencer.ai)
            ? influencer.ai.map(resolveAsset)
            : [],
        videos: Array.isArray(influencer.videos)
            ? influencer.videos.map(resolveAsset)
            : [],
        previews: {
            profile: resolveAsset(influencer.previews?.profile),
            banner: resolveAsset(influencer.previews?.banner),
            pictures: Array.isArray(influencer.previews?.pictures)
                ? influencer.previews.pictures.map(resolveAsset)
                : [],
            ai: Array.isArray(influencer.previews?.ai)
                ? influencer.previews.ai.map(resolveAsset)
                : [],
            videos: Array.isArray(influencer.previews?.videos)
                ? influencer.previews.videos.map(resolveAsset)
                : []
        }
    }));
}

export default getInfluencers;