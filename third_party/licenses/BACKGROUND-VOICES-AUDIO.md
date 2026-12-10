# Background voices: field recordings of people

Open field recordings for four places: the vigil outside Ellery, the party on the third
floor, the Lyric's bar, and the student flashbacks. The list is
`src/data/background-voices-audio.js`; `tools/chunk_surfer/build-background-voices-audio.mjs`
downloads exactly that list and refuses any page that does not carry the licence the data
claims, or that carries a NonCommercial or ShareAlike licence. The credits print from the
same list (`src/data/credits.js`, "Background Voices Recordings").

Every input is the published Freesound HQ MP3 preview (about 128 kbps), not the original
upload: the game bitcrushes these at playback, so the original's extra resolution would not
survive. Each is excerpted where noted, made mono, band-limited (90 Hz to 9 kHz), loudness
matched to -25 LUFS, and looped with an equal-power crossfade. Per-file hashes, filters
and measurements: `public/audio/background-voices/provenance.json`.

## Used

| Place | Recording | Author | Licence | Use |
|---|---|---|---|---|
| Vigil | [Crowd Waiting Menin Gate 2016.wav](https://freesound.org/people/Stitlown/sounds/399070/) | Stitlown | CC0 1.0 | Whole (12 s). A large, mostly British crowd waiting for the evening remembrance service, Ypres. |
| Vigil | [crowd_of_people_in_a_hall.wav](https://freesound.org/people/kwahmah_02/sounds/254810/) | kwahmah_02 | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | 78 s from 1 s. A crowd sheltering from rain at a school summer fair, Rotherham. |
| Party | [Full Drunken Atmos 1.WAV](https://freesound.org/people/Cheeseheadburger/sounds/170479/) | Cheeseheadburger | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Whole. A London drinks party. |
| Party | [Medium house party walla, ambience, chatter.wav](https://freesound.org/people/SpliceSound/sounds/338114/) | SpliceSound | CC0 1.0 | Whole. A house party heard at a distance. |
| Bar | [London Pub Ambience](https://freesound.org/people/mdayalan/sounds/398224/) | mdayalan | CC0 1.0 | 90 s from 7:00, after the music has fallen away. |
| Bar | [Bar atmosphere - Busy.wav](https://freesound.org/people/fogma/sounds/19869/) | fogma | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | 90 s from 6:00. Imperial College Union Bar on a busy night. |
| Bar | [noisy_cambridge_pub.wav](https://freesound.org/people/Zac_Gist/sounds/457286/) | Zac_Gist | CC0 1.0 | Whole. A packed Cambridge pub, for the peaks. |
| Students | [Room Tone - KCB before practice classical orchestra](https://freesound.org/people/leauronz/sounds/728165/) | leauronz | CC0 1.0 | Whole. Royal Conservatory of Brussels practice room: chatter, snares warming up. |
| Students | [College practice room hallway](https://freesound.org/people/WillLikesSound/sounds/760084/) | WillLikesSound | CC0 1.0 | Whole. A practice-room corridor. |
| Students | [University of Exeter on a windy day.wav](https://freesound.org/people/lyndseymel/sounds/241371/) | lyndseymel | CC0 1.0 | 54 s from 1:04: the Atrium, indoors. |

The CC BY items are credited by title, author, link and licence, with the changes made.

## Considered and not used

| Recording | Licence | Why not |
|---|---|---|
| [Protesting Crowd, Climate Strike, Guildford](https://freesound.org/people/InspectorJ/sounds/485621/), InspectorJ | CC0 1.0 | Chanting strikers: the wrong register for a polite preservation vigil. Fits the separate student strike if it is ever heard. |
| [Protest.wav](https://freesound.org/people/Tessa_Elieff/sounds/191298/) (Trafalgar Square), Tessa_Elieff | CC BY 3.0 | Angry chanting; wrong register. |
| [rallyclap.mp3](https://freesound.org/people/mw_1984/sounds/37812/), mw_1984 | CC0 1.0 | Applause for a speaker, but a 12 s, 128 kbps MP3 from Australia. |
| [WeddingClap.wav](https://freesound.org/people/acclivity/sounds/324103/) (Trinity College Chapel), acclivity | CC BY-NC 4.0 | NonCommercial. |
| [Pub ambience #2](https://freesound.org/people/arnaud%20coutancier/sounds/435942/) (Royal Oak, Dorchester), arnaud coutancier | CC BY-NC 3.0 | NonCommercial. |
| [SSE Vintage Crowds 2](https://freesound.org/people/craigsmith/packs/37689/), craigsmith | (pack) | Restored US television walla; American voices. |
| BBC Sound Effects archive | RemArc | Research, education and personal use only. |
