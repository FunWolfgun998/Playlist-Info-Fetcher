const htmlEl = document.documentElement;
const themeIcon = document.getElementById('theme-icon');
const langSelect = document.getElementById('lang-select');

// Ripristina tema salvato
const savedTheme = localStorage.getItem('theme');
if (savedTheme === 'light') {
    htmlEl.classList.remove('dark');
    themeIcon.textContent = 'dark_mode';
} else {
    htmlEl.classList.add('dark');
    themeIcon.textContent = 'light_mode';
}

let currentLang = localStorage.getItem('lang') || 'en';
langSelect.value = currentLang;
htmlEl.setAttribute('lang', currentLang);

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
    htmlEl.setAttribute('lang', currentLang);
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
        const dict = translations[currentLang] || translations['en'] || {};
        btnText.innerText = dict['btn.copied'] || "Copied!";
        setTimeout(() => {
            const currentDict = translations[currentLang] || translations['en'] || {};
            btnText.innerText = currentDict['btn.copy'] || "Copy Payload";
        }, 2000);
    }).catch(err => {
        console.error("Failed to copy text:", err);
    });
});

// Carica lo script prima in locale (../), poi fallback da GitHub Raw
async function loadExtractorScript() {
    const sources = [
        '../YouTube-Music-playlist-extractor.js',
        'https://raw.githubusercontent.com/FunWolfgun998/YouTube-Music-playlist-extractor/main/YouTube-Music-playlist-extractor.js'
    ];

    for (const url of sources) {
        try {
            const response = await fetch(url);
            if (response.ok) {
                rawExtractorCode = await response.text();
                applySyntaxHighlighting(rawExtractorCode);
                return;
            }
        } catch (error) {
            console.warn(`Impossibile caricare da ${url}:`, error);
        }
    }

    console.error("Errore nel caricamento dello script da tutte le sorgenti.");
    document.getElementById('visible-code-block').innerText = "// Error loading script. Please check connection.";
}

// ==========================================
// SYNTAX HIGHLIGHTER (Single-Pass Tokenizer)
// ==========================================
function applySyntaxHighlighting(code) {
    if (!code) return;
    const escaped = code
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

    const tokenRegex = /(\/\/.*)|('.*?'|".*?"|`[\s\S]*?`)|\b(const|let|var|function|if|else|return|try|catch|new|for|forEach|switch|case|break|default)\b|\b(document|window|console|prompt|alert|JSON|URL|Blob|Array|Object|String|Math)\b|\b(getElementById|querySelectorAll|querySelector|forEach|push|sort|split|map|filter|trim|toLowerCase|includes|replace|localeCompare|stringify|createObjectURL|appendChild|removeChild|click|log|warn|error)\b/g;

    const highlighted = escaped.replace(tokenRegex, (match, comment, str, kw, attr, func) => {
        if (comment) return `<span class="code-comment">${comment}</span>`;
        if (str) return `<span class="code-str">${str}</span>`;
        if (kw) return `<span class="code-keyword">${kw}</span>`;
        if (attr) return `<span class="code-attr">${attr}</span>`;
        if (func) return `<span class="code-func">${func}</span>`;
        return match;
    });

    document.getElementById('visible-code-block').innerHTML = highlighted;
}

function applyTranslations() {
    const fallbackDict = translations['en'] || {};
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
// SICUREZZA HTML / URL
// ==========================================
function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function sanitizeUrl(url) {
    if (!url || typeof url !== 'string') return '';
    try {
        const parsed = new URL(url.trim());
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
            return parsed.href;
        }
    } catch (e) {
        return '';
    }
    return '';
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
    const lowerName = file.name.toLowerCase();
    const isJSON = lowerName.endsWith('.json');
    const isCSV = lowerName.endsWith('.csv');

    if (!isJSON && !isCSV) {
        alert("Please upload a .json or .csv file.");
        fileInput.value = '';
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
        } catch (err) {
            alert("Error parsing the file. Make sure it's exported correctly.");
            console.error(err);
        } finally {
            fileInput.value = '';
        }
    };
    reader.readAsText(file);
}

// PARSER CSV
function parseCSV(csvText) {
    const lines = csvText
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n')
        .split('\n')
        .filter(l => l.trim() !== '');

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
        const cleanH = h.trim().replace(/^"|"$/g, '').trim().toLowerCase();
        return headerMap[cleanH] || cleanH;
    });

    const result = [];
    for (let i = 1; i < lines.length; i++) {
        const currentLine = lines[i].split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/);
        let obj = {};
        for (let j = 0; j < headers.length; j++) {
            let val = currentLine[j] ? currentLine[j].trim().replace(/^"|"$/g, '').replace(/""/g, '"').trim() : "";
            obj[headers[j]] = val;
        }
        if (Object.keys(obj).length > 0) result.push(obj);
    }
    return result;
}

// ==========================================
// HELPERS INTELLIGENTI (Multi-Piattaforma)
// ==========================================
function extractTrackId(url) {
    if (!url || typeof url !== 'string') return "";
    try {
        const parsed = new URL(url);
        if (parsed.searchParams.has("v")) {
            return parsed.searchParams.get("v");
        }
        if (parsed.hostname === "youtu.be") {
            return parsed.pathname.replace(/^\//, '');
        }
        const parts = parsed.pathname.split('/').filter(Boolean);
        if (parts.length > 0) {
            return parts[parts.length - 1];
        }
    } catch (e) {
        const match = url.match(/(?:v=|\/)([a-zA-Z0-9_-]{8,})/);
        if (match) return match[1];
    }
    return "";
}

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

    const dict = translations[currentLang] || translations['en'] || {};
    document.getElementById('status-badge').textContent = dict['dashboard.status_live'] || "Live Data";
    document.getElementById('drop-title').textContent = dict['dropzone.success'] || "Data Loaded! Dashboard unlocked.";
    document.getElementById('status-badge').className = 'status-badge live';

    const dropIcon = document.getElementById('drop-icon');
    dropIcon.textContent = 'check_circle';
    dropIcon.className = 'material-symbols-outlined drop-icon success';
    document.getElementById('drop-btn').style.display = 'none';

    const hasArtist = data.some(s => s.artist && s.artist.trim() !== "");
    const hasAlbum = data.some(s => s.album && s.album.trim() !== "");
    const hasDuration = data.some(s => s.duration && s.duration.trim() !== "");

    let totalSeconds = 0;
    const artC = {}, albC = {}, artTracks = {}, albTracks = {};
    const artistSplitRegex = /,\s*|\s+&\s+|\s+\be\b\s+|\s+\band\b\s+|\s+\bx\b\s+|\s+\bfeat\.?\b\s+|\s+\bft\.?\b\s+/i;

    data.forEach((s, idx) => {
        if (s.duration) {
            totalSeconds += parseDurationToSeconds(s.duration);
        }

        const trackObj = {
            label: getTrackLabel(s, idx),
            link: sanitizeUrl(s.link)
        };

        if (s.artist && s.artist.trim()) {
            s.artist.split(artistSplitRegex).forEach(a => {
                const name = a.trim();
                if (!name) return;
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

    const sortedA = Object.entries(artC).sort((a, b) => b[1] - a[1]);
    const sortedB = Object.entries(albC).sort((a, b) => b[1] - a[1]);

    // Aggiornamento KPI Modulari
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

    // Sezioni Top & Deep Dive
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

    renderTable(data);

    if (!isLangSwitch) setTimeout(() => document.getElementById('analytics').scrollIntoView({ behavior: 'smooth', block: 'start' }), 300);
}

function renderList(id, arr, unit) {
    document.getElementById(id).innerHTML = arr.slice(0, 15).map(x => `
        <div class="list-item">
            <span class="name">${escapeHtml(x[0])}</span>
            <span class="count">${x[1]} ${escapeHtml(unit)}</span>
        </div>
    `).join('');
}

function renderDeepDive(id, sorted, grouped) {
    document.getElementById(id).innerHTML = sorted.map(x => `
        <div class="dd-item">
            <h4>${escapeHtml(x[0])} (${x[1]})</h4>
            <div class="dd-list">
                ${grouped[x[0]].map(t => {
                    if (t.link) {
                        return `<div><a href="${escapeHtml(t.link)}" target="_blank" rel="noopener noreferrer">${escapeHtml(t.label)}</a></div>`;
                    }
                    return `<div>${escapeHtml(t.label)}</div>`;
                }).join('')}
            </div>
        </div>
    `).join('');
}

function renderTable(data) {
    const dict = translations[currentLang] || translations['en'] || {};

    const hasTitle = data.some(s => s.title && s.title.trim() !== "");
    const hasArtist = data.some(s => s.artist && s.artist.trim() !== "");
    const hasAlbum = data.some(s => s.album && s.album.trim() !== "");
    const hasDuration = data.some(s => s.duration && s.duration.trim() !== "");
    const hasId = data.some(s => s.id && s.id.trim() !== "");
    const hasLink = data.some(s => s.link && s.link.trim() !== "");

    const showTitleColumn = hasTitle || hasLink || hasId;

    let h = `<th>#</th>`;
    if (showTitleColumn) h += `<th>${escapeHtml(dict['table.col_title'] || 'Title')}</th>`;
    if (hasArtist) h += `<th>${escapeHtml(dict['table.col_artist'] || 'Artist')}</th>`;
    if (hasAlbum) h += `<th>${escapeHtml(dict['table.col_album'] || 'Album')}</th>`;
    if (hasDuration) h += `<th>${escapeHtml(dict['table.col_duration'] || 'Duration')}</th>`;
    if (hasId) h += `<th>${escapeHtml(dict['table.col_id'] || 'ID')}</th>`;
    document.getElementById('table-head').innerHTML = h;

    document.getElementById('table-body').innerHTML = data.map((s, i) => {
        const label = getTrackLabel(s, i);
        const safeLink = sanitizeUrl(s.link);

        const titleCell = safeLink
            ? `<a href="${escapeHtml(safeLink)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`
            : escapeHtml(label);

        return `
            <tr>
                <td style="color: var(--text-secondary);">${i + 1}</td>
                ${showTitleColumn ? `<td class="highlight">${titleCell}</td>` : ''}
                ${hasArtist ? `<td>${escapeHtml(s.artist || '')}</td>` : ''}
                ${hasAlbum ? `<td>${escapeHtml(s.album || '')}</td>` : ''}
                ${hasDuration ? `<td class="mono">${escapeHtml(s.duration || '')}</td>` : ''}
                ${hasId ? `<td class="mono-small">${escapeHtml(s.id || '')}</td>` : ''}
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

    navLinks.forEach(link => {
        link.addEventListener('click', function() {
            navLinks.forEach(l => l.classList.remove('active'));
            this.classList.add('active');
        });
    });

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

    window.addEventListener('scroll', () => {
        const isBottom = (window.innerHeight + window.scrollY) >= (document.documentElement.scrollHeight - 60);
        if (isBottom) {
            navLinks.forEach(link => link.classList.remove('active'));
            const projectLink = document.querySelector('.nav-links a[href="#genesis"]');
            if (projectLink) projectLink.classList.add('active');
        }
    }, { passive: true });
}