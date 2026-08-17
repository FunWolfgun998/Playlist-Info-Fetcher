// ==========================================
//   YOUTUBE MUSIC PLAYLIST EXTRACTOR (v3.1)
//             FunWolfgun998© 2026
// ==========================================

(function() {
    console.clear();
    console.log("Starting extraction process...");

    // --- USER CONFIGURATION ---
    
    // Field selection and ordering
    let fieldsPrompt = prompt(
        "1/5. Which fields do you want to extract and in what ORDER?\n" +
        "(Type the numbers consecutively, e.g., '2146' for Artist, Title, Link, Duration)\n" +
        "1: Title\n2: Artist\n3: Album\n4: Link\n5: Video ID\n6: Duration", 
        "123456"
    ) || "123456";
    
    // Remove invalid characters and duplicates to create a clean sequence
    let sequence = Array.from(new Set(fieldsPrompt.replace(/[^1-6]/g, '').split('')));
    if (sequence.length === 0) sequence = ["1", "2", "3", "4", "5", "6"]; // Fallback if empty

    // Map numbers to actual data keys and column names
    const fieldMap = {
        "1": { key: "title", label: "Title" },
        "2": { key: "artist", label: "Artist" },
        "3": { key: "album", label: "Album" },
        "4": { key: "link", label: "Link" },
        "5": { key: "id", label: "ID" },
        "6": { key: "duration", label: "Duration" }
    };

    const selectedFields = sequence.map(num => fieldMap[num]);

    // File Format Selection
    let fileFormat = prompt("2/5. Choose file format (type 'txt', 'csv', or 'json'):", "txt") || "txt";
    fileFormat = fileFormat.toLowerCase().trim();
    if (!['txt', 'csv', 'json'].includes(fileFormat)) fileFormat = 'txt';

    // Separator (Only needed for TXT)
    let separator = " - ";
    if (fileFormat === "txt") {
        separator = prompt("3/5. Choose a separator for the TXT file (e.g., ' - '):", " - ") || " - ";
    }

    // Sorting and Grouping
    let sortBy = prompt(
        "4/5. How do you want to sort the rows?\n" +
        "1: Original (No sorting)\n" +
        "2: Alphabetical (By Artist)\n" +
        "3: Alphabetical (By Title)\n" +
        "4: Alphabetical (By Album)\n" +
        "5: Artist Frequency (Descending - Most songs first)\n" +
        "6: Artist Frequency (Ascending - Least songs first)", 
        "1"
    ) || "1";

    // Filename
    let fileName = prompt("5/5. Enter the filename (without extension):", "my_playlist") || "playlist_export";

    // --- HELPER FUNCTION: SPLIT COLLABORATIONS ---
    function getIndividualArtists(artistString) {
        if (!artistString) return ["Unknown"];
        const separators = /,\s*|\s+&\s+|\s+\be\b\s+|\s+\band\b\s+|\s+\bx\b\s+|\s+\bfeat\.?\b\s+|\s+\bft\.?\b\s+/i;
        let artists = artistString.split(separators).map(a => a.trim()).filter(a => a);
        return artists.length > 0 ? artists : ["Unknown"];
    }

    // --- EXTRACTION PROCESS ---
    const songElements = document.querySelectorAll('ytmusic-playlist-shelf-renderer ytmusic-responsive-list-item-renderer');
    let extractedData = [];

    console.log(`Found ${songElements.length} songs strictly in the playlist. Processing...`);

    songElements.forEach(song => {
        try {
            const titleEl = song.querySelector('.title-column yt-formatted-string');
            const secondaryCols = song.querySelectorAll('.secondary-flex-columns yt-formatted-string');
            const linkTag = song.querySelector('a[href*="watch?v="]');
            
            // Estrazione mirata e robusta della durata
            let rawDuration = "";
            const durationEl = song.querySelector('yt-formatted-string.fixed-column');
            if (durationEl) {
                rawDuration = durationEl.innerText.replace(/[\n\r]/g, "").trim();
            } else {
                // Ricerca ciclica tra le colonne fisse cercando la presenza di ":" (formato tempo)
                const fixedColumns = song.querySelectorAll('.fixed-column');
                for (const col of fixedColumns) {
                    const text = col.innerText.replace(/[\n\r]/g, "").trim();
                    if (text.includes(':')) {
                        rawDuration = text;
                        break;
                    }
                }
            }

            // Fallback nel caso in cui non sia stata ancora trovata la durata
            if (!rawDuration) {
                const fallbackDurationEl = song.querySelector('.duration-column') || song.querySelector('.duration');
                rawDuration = fallbackDurationEl ? fallbackDurationEl.innerText.replace(/[\n\r]/g, "").trim() : "";
            }
            
            let rawTitle = titleEl ? titleEl.innerText.replace(/[\n\r]/g, "").trim() : "";
            let rawArtist = secondaryCols.length > 0 ? secondaryCols[0].innerText.replace(/[\n\r]/g, "").trim() : "";
            let rawAlbum = secondaryCols.length > 1 ? secondaryCols[1].innerText.replace(/[\n\r]/g, "").trim() : "";
            
            if (!rawTitle || rawTitle.includes("[Deleted") || rawTitle.includes("[Private") || rawTitle.includes("[Video ")) {
                return; 
            }

            let rawLink = "";
            let rawId = "";
            if (linkTag && linkTag.href) {
                try {
                    rawId = new URL(linkTag.href).searchParams.get("v") || "";
                    if (rawId) rawLink = `https://music.youtube.com/watch?v=${rawId}`;
                } catch (e) {
                    console.warn("Could not parse URL, skipping ID extraction.");
                }
            }

            const rawDataMap = { title: rawTitle, artist: rawArtist, album: rawAlbum, link: rawLink, id: rawId, duration: rawDuration };

            if (rawTitle || rawArtist) {
                let finalSongObject = {};
                
                selectedFields.forEach(field => {
                    finalSongObject[field.key] = rawDataMap[field.key];
                });

                const splitArtists = getIndividualArtists(rawArtist);
                
                finalSongObject._rawTitle = rawTitle || "";
                finalSongObject._rawAlbum = rawAlbum || "";
                finalSongObject._fullArtistString = rawArtist || "Unknown";
                finalSongObject._primaryArtist = splitArtists[0];
                finalSongObject._allArtists = splitArtists;

                extractedData.push(finalSongObject);
            }
        } catch (err) {
            console.error("Error processing a row:", err);
        }
    });

    if (extractedData.length === 0) {
        alert("No songs found! Make sure you are on a playlist page and have scrolled down manually to load the tracks.");
        return;
    }

    // --- DATA ANALYTICS & SORTING ---
    const artistFreq = {};
    extractedData.forEach(song => {
        song._allArtists.forEach(artist => {
            artistFreq[artist] = (artistFreq[artist] || 0) + 1;
        });
    });

    switch (sortBy) {
        case "2":
            extractedData.sort((a, b) => a._primaryArtist.localeCompare(b._primaryArtist));
            break;
        case "3":
            extractedData.sort((a, b) => a._rawTitle.localeCompare(b._rawTitle));
            break;
        case "4":
            extractedData.sort((a, b) => a._rawAlbum.localeCompare(b._rawAlbum));
            break;
        case "5":
            extractedData.sort((a, b) => {
                let diff = artistFreq[b._primaryArtist] - artistFreq[a._primaryArtist];
                return diff === 0 ? a._primaryArtist.localeCompare(b._primaryArtist) : diff;
            });
            break;
        case "6":
            extractedData.sort((a, b) => {
                let diff = artistFreq[a._primaryArtist] - artistFreq[b._primaryArtist];
                return diff === 0 ? a._primaryArtist.localeCompare(b._primaryArtist) : diff;
            });
            break;
    }
    
    extractedData.forEach(item => {
        delete item._rawTitle;
        delete item._rawAlbum;
        delete item._fullArtistString;
        delete item._primaryArtist;
        delete item._allArtists;
    });

    // --- FORMATTING & DOWNLOADING ---
    let finalContent = "";
    let mimeType = "text/plain";
    let fullFileName = `${fileName}.${fileFormat}`;

    switch (fileFormat) {
        case "json":
            mimeType = "application/json";
            finalContent = JSON.stringify(extractedData, null, 2);
            break;

        case "csv":
            mimeType = "text/csv";
            const headers = selectedFields.map(f => f.label);
            finalContent += headers.join(",") + "\n";
            
            extractedData.forEach(item => {
                let row = selectedFields.map(field => {
                    const txt = item[field.key] || "";
                    return `"${txt.replace(/"/g, '""')}"`; 
                });
                finalContent += row.join(",") + "\n";
            });
            break;

        case "txt":
        default:
            mimeType = "text/plain";
            extractedData.forEach(item => {
                let row = selectedFields
                    .map(field => item[field.key])
                    .filter(val => val !== undefined && val !== "");
                finalContent += row.join(separator) + "\n";
            });
            break;
    }

    const blob = new Blob([finalContent], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const linkElement = document.createElement('a');
    linkElement.href = url;
    linkElement.download = fullFileName;
    
    document.body.appendChild(linkElement);
    linkElement.click();
    document.body.removeChild(linkElement);
    URL.revokeObjectURL(url);

    const sortedLeaderboard = Object.entries(artistFreq).sort((a, b) => b[1] - a[1]);

    console.log("==========================================");
    console.log("🎉 EXTRACTION COMPLETE!");
    console.log(`📁 File downloaded: ${fullFileName}`);
    console.log(`🎵 Total Valid Songs Processed: ${extractedData.length}`);
    console.log(`🎤 Total Individual Artists Found: ${Object.keys(artistFreq).length}`);
    console.log("==========================================");
    console.log("🏆 ARTIST LEADERBOARD (By number of songs):");
    
    sortedLeaderboard.forEach((entry, index) => {
        let count = entry[1];
        console.log(`${index + 1}. ${entry[0]} - ${count} song${count > 1 ? 's' : ''}`);
    });
    console.log("==========================================");

})();