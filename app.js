const htmlEl = document.documentElement;
const themeIcon = document.getElementById('theme-icon');
const langSelect = document.getElementById('lang-select');

let currentLang = localStorage.getItem('lang') || 'en';
langSelect.value = currentLang;

let translations = {};

// Caricamento asincrono del file locales.json
async function initTranslations() {
    try {
        const response = await fetch('locales.json');
        if (!response.ok) throw new Error("Impossible to load locales.json");
        translations = await response.json();
        applyTranslations();
        if (window.currentExtractedData) {
            activateAnalytics(window.currentExtractedData, true);
        }
    } catch (error) {
        console.error("Initialization of translations failed:", error);
    }
}

// Inizializza al caricamento della pagina
document.addEventListener('DOMContentLoaded', () => {
    initTranslations();
    loadExtractorScript(); 
});

langSelect.addEventListener('change', (e) => {
    currentLang = e.target.value;
    localStorage.setItem('lang', currentLang);
    applyTranslations();
    if (window.currentExtractedData) activateAnalytics(window.currentExtractedData, true);
});

document.getElementById('theme-toggle').addEventListener('click', () => {
    htmlEl.classList.toggle('dark');
    const isDark = htmlEl.classList.contains('dark');
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
    themeIcon.textContent = isDark ? 'light_mode' : 'dark_mode';
});
let rawExtractorCode = "";
// COPIARE IL CODICE PURO SENZA BACKTICK
document.getElementById('copy-btn').addEventListener('click', () => {
    if (!rawExtractorCode) return;
    
    navigator.clipboard.writeText(rawExtractorCode.trim()).then(() => {
        const btnText = document.getElementById('copy-text');
        btnText.innerText = "Copied!";
        setTimeout(() => btnText.innerText = "Copy Payload", 2000);
    });
});
async function loadExtractorScript() {
    try {
        // Usa fetch per leggere il tuo file JS reale
        const response = await fetch('YouTube-Music-playlist-extractor.js');
        if (!response.ok) throw new Error("Impossibile caricare lo script");
        
        rawExtractorCode = await response.text();
        applySyntaxHighlighting(rawExtractorCode);
    } catch (error) {
        console.error("Errore nel caricamento dello script:", error);
        document.getElementById('visible-code-block').innerText = "// Error loading script. Please check connection.";
    }
}
// ==========================================
// SYNTAX HIGHLIGHTER (Genera il codice colorato visivamente)
// ==========================================
function applySyntaxHighlighting(code) {
    let highlighted = code
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") // Escape HTML base
        .replace(/(\/\/.*)/g, '<span>$1</span>') // Commenti
        .replace(/('.*?'|".*?"|`[\s\S]*?`)/g, '<span class="code-str">$&</span>') // Stringhe
        .replace(/\b(const|let|var|function|if|else|return|try|catch|new|for|forEach|switch|case|break|default)\b/g, '<span class="code-keyword">$1</span>') // Keywords
        .replace(/\b(document|window|console|prompt|alert|JSON|URL|Blob|Array|Object|String|Math)\b/g, '<span class="code-attr">$1</span>') // Oggetti base
        .replace(/\b(getElementById|querySelectorAll|querySelector|forEach|push|sort|split|map|filter|trim|toLowerCase|includes|replace|localeCompare|stringify|createObjectURL|appendChild|removeChild|click|log|warn|error)\b/g, '<span class="code-func">$1</span>'); // Metodi/Funzioni
    
    document.getElementById('visible-code-block').innerHTML = highlighted;
}

applySyntaxHighlighting();

function applyTranslations() {
    // Dizionario inglese usato come piano di riserva (fallback)
    const fallbackDict = translations['en']; 
    // Dizionario della lingua attuale
    const dict = translations[currentLang] || fallbackDict;

    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        
        // Prendiamo il testo dalla lingua attuale
        let text = dict[key];
        
        // Se il campo non esiste o è impostato a null, prendiamo l'inglese
        if (text === undefined || text === null) {
            text = fallbackDict[key];
        }
        
        // Se text è una stringa (inclusa la stringa vuota ""), aggiorniamo l'HTML
        if (typeof text === 'string') {
            el.textContent = text;
        }
    });
}

// Drag & Drop
const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');

['dragenter', 'dragover', 'dragleave', 'drop'].forEach(e => dropZone.addEventListener(e, x => { x.preventDefault(); x.stopPropagation(); }));
['dragenter', 'dragover'].forEach(e => dropZone.addEventListener(e, () => dropZone.classList.add('drop-active')));
['dragleave', 'drop'].forEach(e => dropZone.addEventListener(e, () => dropZone.classList.remove('drop-active')));
dropZone.addEventListener('drop', e => handleFile(e.dataTransfer.files[0]));
dropZone.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', function() { handleFile(this.files[0]); });

function handleFile(file) {
    if (!file) return;
    const isJSON = file.name.endsWith('.json');
    const isCSV = file.name.endsWith('.csv');
    
    if (!isJSON && !isCSV) {
        alert("Please upload a .json or .csv file.");
        return;
    }

    const reader = new FileReader();
    reader.onload = e => {
        try {
            let data;
            if (isJSON) {
                data = JSON.parse(e.target.result);
            } else if (isCSV) {
                data = parseCSV(e.target.result);
            }
            if (!Array.isArray(data) || data.length === 0) throw new Error("Empty Array");
            activateAnalytics(data);
        } catch(err) { alert("Error parsing the file. Make sure it's exported correctly."); console.error(err); }
    };
    reader.readAsText(file);
}

// PARSER CSV INTELLIGENTE
function parseCSV(csvText) {
    const lines = csvText.split('\n').filter(l => l.trim() !== '');
    if (lines.length < 2) return [];
    
    const headerMap = {
        "title": "title", "titolo": "title",
        "artist": "artist", "artista": "artist",
        "album": "album",
        "link": "link",
        "id": "id", "video id": "id",
        "duration": "duration", "durata": "duration"
    };

    const headers = lines[0].split(',').map(h => {
        const cleanH = h.replace(/^"|"$/g, '').trim().toLowerCase();
        return headerMap[cleanH] || cleanH;
    });

    const result = [];
    for (let i = 1; i < lines.length; i++) {
        const currentLine = lines[i].split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/);
        let obj = {};
        for (let j = 0; j < headers.length; j++) {
            let val = currentLine[j] ? currentLine[j].replace(/^"|"$/g, '').replace(/""/g, '"').trim() : "";
            obj[headers[j]] = val;
        }
        if (Object.keys(obj).length > 0) result.push(obj);
    }
    return result;
}

// Helpers per la Durata
function parseDurationToSeconds(str) {
    if (!str) return 0;
    if (!isNaN(str)) return Number(str);
    const parts = str.split(':').map(Number);
    if (parts.some(isNaN)) return 0;
    
    if (parts.length === 1) {
        return parts[0];
    } else if (parts.length === 2) {
        return parts[0] * 60 + parts[1];
    } else if (parts.length === 3) {
        return parts[0] * 3600 + parts[1] * 60 + parts[2];
    }
    return 0;
}

function formatSecondsToReadable(totalSeconds) {
    if (!totalSeconds || isNaN(totalSeconds) || totalSeconds <= 0) return "N/A";
    const hrs = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    
    let result = [];
    if (hrs > 0) result.push(`${hrs}h`);
    if (mins > 0 || hrs > 0) result.push(`${mins}m`);
    if (secs > 0 || (hrs === 0 && mins === 0)) result.push(`${secs}s`);
    
    return result.join(' ');
}

// ==========================================
// DATA ANALYTICS E RENDERING
// ==========================================
function activateAnalytics(data, isLangSwitch = false) {
    window.currentExtractedData = data;
    document.getElementById('analytics').classList.remove('disabled-section');
    
    const dict = translations[currentLang] || translations['en'];
    if (dict) {
        document.getElementById('status-badge').textContent = dict['dashboard.status_live'] || "Live Data";
        document.getElementById('drop-title').textContent = dict['dropzone.success'] || "Data Loaded!";
    }
    document.getElementById('status-badge').className = 'status-badge live';
    
    const dropIcon = document.getElementById('drop-icon');
    dropIcon.textContent = 'check_circle';
    dropIcon.className = 'material-symbols-outlined drop-icon success';
    document.getElementById('drop-btn').style.display = 'none';
    let totalSeconds = 0;
    const artC = {}, albC = {}, artTracks = {}, albTracks = {};
    
    data.forEach(s => {
        if (s.duration) {
            totalSeconds += parseDurationToSeconds(s.duration);
        }
        if (s.artist) {
            s.artist.split(/,\s*|\s+&\s+|\s+\be\b|\s+\band\b|\s+\bx\b|\s+\bfeat\.?\b|\s+\bft\.?\b/i).forEach(a => {
                const name = a.trim();
                if(!name) return;
                artC[name] = (artC[name] || 0) + 1;
                if (!artTracks[name]) artTracks[name] = [];
                artTracks[name].push(s.title || "Unknown");
            });
        }
        if (s.album) {
            albC[s.album] = (albC[s.album] || 0) + 1;
            if (!albTracks[s.album]) albTracks[s.album] = [];
            albTracks[s.album].push(s.title || "Unknown");
        }
    });

    const sortedA = Object.entries(artC).sort((a,b) => b[1]-a[1]);
    const sortedB = Object.entries(albC).sort((a,b) => b[1]-a[1]);

    document.getElementById('kpi-tracks').innerText = data.length;
    document.getElementById('kpi-artists').innerText = sortedA.length;
    document.getElementById('kpi-albums').innerText = sortedB.length;
    document.getElementById('kpi-duration').innerText = formatSecondsToReadable(totalSeconds);

    renderList('top-artists-list', sortedA, 'tracks');
    renderList('top-albums-list', sortedB, 'tracks');
    renderDeepDive('artist-deep-dive', sortedA, artTracks);
    renderDeepDive('album-deep-dive', sortedB, albTracks);
    renderTable(data);

    if (!isLangSwitch) setTimeout(() => document.getElementById('analytics').scrollIntoView({ behavior: 'smooth', block: 'start' }), 300);
}

function renderList(id, arr, unit) {
    document.getElementById(id).innerHTML = arr.slice(0, 15).map(x => `
        <div class="list-item">
            <span class="name">${x[0]}</span>
            <span class="count">${x[1]} ${unit}</span>
        </div>
    `).join('');
}

function renderDeepDive(id, sorted, grouped) {
    document.getElementById(id).innerHTML = sorted.slice(0, 50).map(x => `
        <div class="dd-item">
            <h4>${x[0]} (${x[1]})</h4>
            <div class="dd-list">
                ${grouped[x[0]].map(t => `<div>${t}</div>`).join('')}
            </div>
        </div>
    `).join('');
}

function renderTable(data) {
    const dict = translations[currentLang] || translations['en'];
    if (!dict) return;
    
    const hasTitle = data.some(s => s.title);
    const hasArtist = data.some(s => s.artist);
    const hasAlbum = data.some(s => s.album);
    const hasDuration = data.some(s => s.duration);
    const hasId = data.some(s => s.id);

    let h = `<th>#</th>`;
    if(hasTitle) h += `<th>${dict['table.col_title'] || 'Title'}</th>`;
    if(hasArtist) h += `<th>${dict['table.col_artist'] || 'Artist'}</th>`;
    if(hasAlbum) h += `<th>${dict['table.col_album'] || 'Album'}</th>`;
    if(hasDuration) h += `<th>${dict['table.col_duration'] || 'Duration'}</th>`;
    if(hasId) h += `<th>ID</th>`;
    document.getElementById('table-head').innerHTML = h;

    document.getElementById('table-body').innerHTML = data.map((s, i) => `
        <tr>
            <td style="color: var(--text-secondary);">${i+1}</td>
            ${hasTitle ? `<td class="highlight">${s.title ? `<a href="${s.link}" target="_blank">${s.title}</a>` : ''}</td>` : ''}
            ${hasArtist ? `<td>${s.artist || ''}</td>` : ''}
            ${hasAlbum ? `<td>${s.album || ''}</td>` : ''}
            ${hasDuration ? `<td class="mono">${s.duration || ''}</td>` : ''}
            ${hasId ? `<td class="mono-small">${s.id || ''}</td>` : ''}
        </tr>
    `).join('');
}