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
    initScrollSpy();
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
// SYNTAX HIGHLIGHTER
// ==========================================
function applySyntaxHighlighting(code) {
    if (!code) return;
    let highlighted = code
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/(\/\/.*)/g, '<span class="code-comment">$1</span>')
        .replace(/('.*?'|".*?"|`[\s\S]*?`)/g, '<span class="code-str">$&</span>')
        .replace(/\b(const|let|var|function|if|else|return|try|catch|new|for|forEach|switch|case|break|default)\b/g, '<span class="code-keyword">$1</span>')
        .replace(/\b(document|window|console|prompt|alert|JSON|URL|Blob|Array|Object|String|Math)\b/g, '<span class="code-attr">$1</span>')
        .replace(/\b(getElementById|querySelectorAll|querySelector|forEach|push|sort|split|map|filter|trim|toLowerCase|includes|replace|localeCompare|stringify|createObjectURL|appendChild|removeChild|click|log|warn|error)\b/g, '<span class="code-func">$1</span>');
    
    document.getElementById('visible-code-block').innerHTML = highlighted;
}

function applyTranslations() {
    const fallbackDict = translations['en']; 
    const dict = translations[currentLang] || fallbackDict;

    if (!dict) return;

    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        let text = dict[key];
        
        if (text === undefined || text === null) {
            text = fallbackDict[key];
        }
        
        if (typeof text === 'string') {
            el.textContent = text;
        }
    });
}

// ==========================================
// DRAG & DROP E GESTIONE FILE
// ==========================================
const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');

['dragenter', 'dragover', 'dragleave', 'drop'].forEach(e => dropZone.addEventListener(e, x => { x.preventDefault(); x.stopPropagation(); }));
['dragenter', 'dragover'].forEach(e => dropZone.addEventListener(e, () => dropZone.classList.add('drop-active')));
['dragleave', 'drop'].forEach(e => dropZone.addEventListener(e, () => dropZone.classList.remove('drop-active')));

dropZone.addEventListener('drop', e => handleFile(e.dataTransfer.files[0]));

dropZone.addEventListener('click', (e) => {
    if (e.target !== fileInput) fileInput.click();
});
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

// PARSER CSV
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

// ==========================================
// HELPERS INTELLIGENTI (Multi-Piattaforma)
// ==========================================

// Estrae l'ID da un URL (YouTube, Spotify, Apple Music o generico)
function extractTrackId(url) {
    if (!url || typeof url !== 'string') return "";
    try {
        const parsed = new URL(url);
        // YouTube / YouTube Music standard: ?v=ID
        if (parsed.searchParams.has("v")) {
            return parsed.searchParams.get("v");
        }
        // youtu.be short URL
        if (parsed.hostname === "youtu.be") {
            return parsed.pathname.replace(/^\//, '');
        }
        // Spotify / Apple Music / Altri (prende l'ultimo segmento del path)
        const parts = parsed.pathname.split('/').filter(Boolean);
        if (parts.length > 0) {
            return parts[parts.length - 1];
        }
    } catch (e) {
        // Fallback tramite Regex per trovare stringhe ID tipiche
        const match = url.match(/(?:v=|\/)([a-zA-Z0-9_-]{8,})/);
        if (match) return match[1];
    }
    return "";
}

// Genera un'etichetta coerente: Titolo > Track (ID) > Open Track ↗ > Track #N
function getTrackLabel(s, index = null) {
    if (s.title && s.title.trim()) return s.title.trim();
    
    const id = (s.id && s.id.trim()) || extractTrackId(s.link);
    if (id) return `Track (${id})`;
    
    if (s.link && s.link.trim()) return "Open Track ↗";
    
    return index !== null ? `Track #${index + 1}` : "Track";
}

function parseDurationToSeconds(str) {
    if (!str) return 0;
    if (!isNaN(str)) return Number(str);
    const parts = str.split(':').map(Number);
    if (parts.some(isNaN)) return 0;
    
    if (parts.length === 1) return parts[0];
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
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
// DATA ANALYTICS E RENDERING DINAMICO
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

    // 1. Rileva i campi presenti nel dataset
    const hasArtist = data.some(s => s.artist && s.artist.trim() !== "");
    const hasAlbum = data.some(s => s.album && s.album.trim() !== "");
    const hasDuration = data.some(s => s.duration && s.duration.trim() !== "");

    let totalSeconds = 0;
    const artC = {}, albC = {}, artTracks = {}, albTracks = {};
    
    data.forEach((s, idx) => {
        if (s.duration) {
            totalSeconds += parseDurationToSeconds(s.duration);
        }
        
        // Genera la card traccia per il deep dive con link annesso
        const trackObj = {
            label: getTrackLabel(s, idx),
            link: s.link && s.link.trim() ? s.link.trim() : ""
        };

        if (s.artist && s.artist.trim()) {
            s.artist.split(/,\s*|\s+&\s+|\s+\be\b|\s+\band\b|\s+\bx\b|\s+\bfeat\.?\b|\s+\bft\.?\b/i).forEach(a => {
                const name = a.trim();
                if(!name) return;
                artC[name] = (artC[name] || 0) + 1;
                if (!artTracks[name]) artTracks[name] = [];
                artTracks[name].push(trackObj);
            });
        }
        if (s.album && s.album.trim()) {
            const alb = s.album.trim();
            albC[alb] = (albC[alb] || 0) + 1;
            if (!albTracks[alb]) albTracks[alb] = [];
            albTracks[alb].push(trackObj);
        }
    });

    const sortedA = Object.entries(artC).sort((a,b) => b[1]-a[1]);
    const sortedB = Object.entries(albC).sort((a,b) => b[1]-a[1]);

    // 2. Aggiornamento KPI Modulari
    document.getElementById('kpi-tracks').innerText = data.length;
    
    const kpiArtistsCard = document.getElementById('kpi-card-artists');
    if (hasArtist) {
        kpiArtistsCard.style.display = '';
        document.getElementById('kpi-artists').innerText = sortedA.length;
    } else {
        kpiArtistsCard.style.display = 'none';
    }

    const kpiAlbumsCard = document.getElementById('kpi-card-albums');
    if (hasAlbum) {
        kpiAlbumsCard.style.display = '';
        document.getElementById('kpi-albums').innerText = sortedB.length;
    } else {
        kpiAlbumsCard.style.display = 'none';
    }

    const kpiDurationCard = document.getElementById('kpi-card-duration');
    if (hasDuration && totalSeconds > 0) {
        kpiDurationCard.style.display = '';
        document.getElementById('kpi-duration').innerText = formatSecondsToReadable(totalSeconds);
    } else {
        kpiDurationCard.style.display = 'none';
    }

    // 3. Gestione Sezioni Top & Deep Dive
    const topArtistsCard = document.getElementById('top-artists-card');
    const artistDeepDiveCard = document.getElementById('artist-deep-dive-card');
    const topAlbumsCard = document.getElementById('top-albums-card');
    const albumDeepDiveCard = document.getElementById('album-deep-dive-card');
    
    const topListsGrid = document.getElementById('top-lists-grid');
    const deepDiveGrid = document.getElementById('deep-dive-grid');

    topArtistsCard.style.display = hasArtist ? '' : 'none';
    artistDeepDiveCard.style.display = hasArtist ? '' : 'none';
    topAlbumsCard.style.display = hasAlbum ? '' : 'none';
    albumDeepDiveCard.style.display = hasAlbum ? '' : 'none';

    topListsGrid.style.display = (hasArtist || hasAlbum) ? '' : 'none';
    deepDiveGrid.style.display = (hasArtist || hasAlbum) ? '' : 'none';

    if (hasArtist) {
        renderList('top-artists-list', sortedA, 'tracks');
        renderDeepDive('artist-deep-dive', sortedA, artTracks);
    }
    if (hasAlbum) {
        renderList('top-albums-list', sortedB, 'tracks');
        renderDeepDive('album-deep-dive', sortedB, albTracks);
    }

    // 4. Tabella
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
    document.getElementById(id).innerHTML = sorted.map(x => `
        <div class="dd-item">
            <h4>${x[0]} (${x[1]})</h4>
            <div class="dd-list">
                ${grouped[x[0]].map(t => {
                    if (t.link) {
                        return `<div><a href="${t.link}" target="_blank" rel="noopener noreferrer" style="color: inherit; text-decoration: none;" onmouseover="this.style.textDecoration='underline'" onmouseout="this.style.textDecoration='none'">${t.label}</a></div>`;
                    }
                    return `<div>${t.label}</div>`;
                }).join('')}
            </div>
        </div>
    `).join('');
}

function renderTable(data) {
    const dict = translations[currentLang] || translations['en'];
    if (!dict) return;
    
    const hasTitle = data.some(s => s.title && s.title.trim() !== "");
    const hasArtist = data.some(s => s.artist && s.artist.trim() !== "");
    const hasAlbum = data.some(s => s.album && s.album.trim() !== "");
    const hasDuration = data.some(s => s.duration && s.duration.trim() !== "");
    const hasId = data.some(s => s.id && s.id.trim() !== "");
    const hasLink = data.some(s => s.link && s.link.trim() !== "");

    // Mostra la colonna titolo se c'è il titolo O se c'è un link/ID
    const showTitleColumn = hasTitle || hasLink || hasId;

    let h = `<th>#</th>`;
    if(showTitleColumn) h += `<th>${dict['table.col_title'] || 'Title'}</th>`;
    if(hasArtist) h += `<th>${dict['table.col_artist'] || 'Artist'}</th>`;
    if(hasAlbum) h += `<th>${dict['table.col_album'] || 'Album'}</th>`;
    if(hasDuration) h += `<th>${dict['table.col_duration'] || 'Duration'}</th>`;
    if(hasId) h += `<th>ID</th>`;
    document.getElementById('table-head').innerHTML = h;

    document.getElementById('table-body').innerHTML = data.map((s, i) => {
        const label = getTrackLabel(s, i);
        const link = s.link && s.link.trim() ? s.link.trim() : "";

        const titleCell = link 
            ? `<a href="${link}" target="_blank" rel="noopener noreferrer">${label}</a>`
            : label;

        return `
            <tr>
                <td style="color: var(--text-secondary);">${i+1}</td>
                ${showTitleColumn ? `<td class="highlight">${titleCell}</td>` : ''}
                ${hasArtist ? `<td>${s.artist || ''}</td>` : ''}
                ${hasAlbum ? `<td>${s.album || ''}</td>` : ''}
                ${hasDuration ? `<td class="mono">${s.duration || ''}</td>` : ''}
                ${hasId ? `<td class="mono-small">${s.id || ''}</td>` : ''}
            </tr>
        `;
    }).join('');
}

// ==========================================
// SCROLL SPY & GESTIONE CLICK MENU
// ==========================================
function initScrollSpy() {
    const sections = document.querySelectorAll('section');
    const navLinks = document.querySelectorAll('.nav-links a');

    // 1. Spostamento istantaneo al Click
    navLinks.forEach(link => {
        link.addEventListener('click', function() {
            navLinks.forEach(l => l.classList.remove('active'));
            this.classList.add('active');
        });
    });

    // 2. Intersection Observer per lo scroll normale
    const observerOptions = {
        root: null,
        rootMargin: '-80px 0px -40% 0px',
        threshold: 0
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                let currentId = entry.target.getAttribute('id');
                if (currentId === 'protocol') currentId = 'extractor';

                const isBottom = (window.innerHeight + window.scrollY) >= (document.documentElement.scrollHeight - 60);
                if (!isBottom) {
                    navLinks.forEach(link => link.classList.remove('active'));
                    const activeLink = document.querySelector(`.nav-links a[href="#${currentId}"]`);
                    if (activeLink) activeLink.classList.add('active');
                }
            }
        });
    }, observerOptions);

    sections.forEach(section => observer.observe(section));

    // 3. Listener per fondo pagina
    window.addEventListener('scroll', () => {
        const isBottom = (window.innerHeight + window.scrollY) >= (document.documentElement.scrollHeight - 60);
        if (isBottom) {
            navLinks.forEach(link => link.classList.remove('active'));
            const projectLink = document.querySelector('.nav-links a[href="#genesis"]');
            if (projectLink) projectLink.classList.add('active');
        }
    }, { passive: true });
}