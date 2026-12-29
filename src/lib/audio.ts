// Featured single-track configuration served directly from local app assets (zero external requests)

export interface FeaturedTrack {
  title: string;
  artist: string;
  audioUrl: string;
  coverUrl: string;
}

export const FEATURED_TRACK: FeaturedTrack = {
  title: 'The End of the World',
  artist: 'Sienna Spiro',
  audioUrl: '/assets/aistudio/SIENNA_SPIRO_-_The_End_Of_The_World_From_Avengers_ef313c51.m4a',
  coverUrl: '/src/assets/images/music_cover_art_1798326650599.jpg',
};
