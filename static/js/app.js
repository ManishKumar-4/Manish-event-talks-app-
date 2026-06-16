// --- Global State ---
let allReleases = [];
let filteredReleases = [];
let currentCategory = 'all';
let searchQuery = '';
let selectedRelease = null;

// --- DOM Elements ---
const elements = {
    refreshBtn: document.getElementById('refresh-btn'),
    refreshIcon: document.getElementById('refresh-icon'),
    lastUpdatedText: document.getElementById('last-updated-text'),
    
    // Stats
    countFeatures: document.getElementById('count-features'),
    countIssues: document.getElementById('count-issues'),
    countDeprecations: document.getElementById('count-deprecations'),
    countTotal: document.getElementById('count-total'),
    
    // Search & Filters
    searchInput: document.getElementById('search-input'),
    clearSearchBtn: document.getElementById('clear-search-btn'),
    filterPills: document.getElementById('type-filter-pills'),
    
    // Main Section states
    loadingSpinner: document.getElementById('loading-spinner'),
    emptyState: document.getElementById('empty-state'),
    errorState: document.getElementById('error-state'),
    errorMessage: document.getElementById('error-message'),
    retryBtn: document.getElementById('retry-btn'),
    feedContainer: document.getElementById('release-notes-feed'),
    
    // Tweet Modal
    tweetModal: document.getElementById('tweet-modal'),
    tweetTextarea: document.getElementById('tweet-textarea'),
    charProgressRing: document.getElementById('char-progress-ring'),
    charCountText: document.getElementById('char-count-text'),
    tweetPreviewText: document.getElementById('tweet-preview-text'),
    tweetTimeStamp: document.getElementById('tweet-time-stamp'),
    closeModalBtn: document.getElementById('close-modal-btn'),
    modalCancelBtn: document.getElementById('modal-cancel-btn'),
    modalSubmitBtn: document.getElementById('modal-submit-btn'),
    
    // Toast Notification
    toast: document.getElementById('toast-notification'),
    toastMessage: document.getElementById('toast-message')
};

// --- Progress Ring Configuration ---
const RING_RADIUS = 9;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

// --- Initialize App ---
document.addEventListener('DOMContentLoaded', () => {
    // Setup progress ring SVG details
    elements.charProgressRing.style.strokeDasharray = `${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`;
    elements.charProgressRing.style.strokeDashoffset = RING_CIRCUMFERENCE;
    
    // Bind Event Listeners
    elements.refreshBtn.addEventListener('click', () => loadReleases(true));
    elements.retryBtn.addEventListener('click', () => loadReleases(true));
    
    elements.searchInput.addEventListener('input', handleSearchInput);
    elements.clearSearchBtn.addEventListener('click', clearSearch);
    
    // Pill filtering
    elements.filterPills.addEventListener('click', handlePillClick);
    
    // Modal buttons
    elements.closeModalBtn.addEventListener('click', closeModal);
    elements.modalCancelBtn.addEventListener('click', closeModal);
    elements.modalSubmitBtn.addEventListener('click', postTweet);
    elements.tweetTextarea.addEventListener('input', handleTweetInput);
    
    // Close modal on clicking outside
    elements.tweetModal.addEventListener('click', (e) => {
        if (e.target === elements.tweetModal) closeModal();
    });
    
    // Load initial feed
    loadReleases(false);
    
    // Initialize icons
    lucide.createIcons();
});

// --- Fetch Feed ---
async function loadReleases(forceRefresh = false) {
    showState('loading');
    
    if (forceRefresh) {
        elements.refreshIcon.classList.add('spinning');
        elements.refreshBtn.disabled = true;
    }
    
    try {
        const response = await fetch(`/api/releases?force_refresh=${forceRefresh}`);
        const result = await response.json();
        
        if (!response.ok || !result.success) {
            throw new Error(result.error || 'Failed to fetch release notes.');
        }
        
        allReleases = result.releases;
        
        // Update updated timestamp UI
        updateTimestampUI(result.last_fetched);
        
        // Update dashboard stats
        updateStats();
        
        // Filter and Render
        applyFilters();
        
        if (forceRefresh) {
            showToast('Feed synced with Google Cloud Release Notes');
        }
    } catch (error) {
        console.error('Error fetching release notes:', error);
        elements.errorMessage.innerText = error.message || 'Could not fetch updates from Google feeds. Please check your network connection.';
        showState('error');
    } finally {
        if (forceRefresh) {
            elements.refreshIcon.classList.remove('spinning');
            elements.refreshBtn.disabled = false;
        }
    }
}

// --- UI State Management ---
function showState(state) {
    elements.loadingSpinner.style.display = state === 'loading' ? 'flex' : 'none';
    elements.feedContainer.style.display = state === 'data' ? 'flex' : 'none';
    elements.emptyState.style.display = state === 'empty' ? 'flex' : 'none';
    elements.errorState.style.display = state === 'error' ? 'flex' : 'none';
}

function updateTimestampUI(timestamp) {
    if (!timestamp) {
        elements.lastUpdatedText.innerText = 'Updated: Unknown';
        return;
    }
    const date = new Date(timestamp * 1000);
    const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    elements.lastUpdatedText.innerHTML = `<i data-lucide="clock"></i> Synced at ${timeStr}`;
    lucide.createIcons({
        attrs: { class: 'lucide-icon-inline' },
        nameList: ['clock']
    });
}

// --- Dashboard Stats Calculations ---
function updateStats() {
    let features = 0;
    let issues = 0;
    let deprecations = 0;
    
    allReleases.forEach(item => {
        const type = item.type.toLowerCase();
        if (type.includes('feature') || type.includes('beta')) {
            features++;
        } else if (type.includes('issue') || type.includes('bug') || type.includes('known')) {
            issues++;
        } else if (type.includes('deprecation') || type.includes('deprecated') || type.includes('remove')) {
            deprecations++;
        }
    });
    
    // Animate stats values
    animateValue(elements.countFeatures, features);
    animateValue(elements.countIssues, issues);
    animateValue(elements.countDeprecations, deprecations);
    animateValue(elements.countTotal, allReleases.length);
}

function animateValue(obj, endVal, duration = 800) {
    let startTimestamp = null;
    const startVal = parseInt(obj.innerText) || 0;
    
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        obj.innerText = Math.floor(progress * (endVal - startVal) + startVal);
        if (progress < 1) {
            window.requestAnimationFrame(step);
        } else {
            obj.innerText = endVal;
        }
    };
    window.requestAnimationFrame(step);
}

// --- Filtering & Search Logic ---
function handleSearchInput(e) {
    searchQuery = e.target.value.trim().toLowerCase();
    elements.clearSearchBtn.style.display = searchQuery ? 'flex' : 'none';
    applyFilters();
}

function clearSearch() {
    elements.searchInput.value = '';
    searchQuery = '';
    elements.clearSearchBtn.style.display = 'none';
    applyFilters();
}

function handlePillClick(e) {
    const pill = e.target.closest('.pill');
    if (!pill) return;
    
    // Update active UI
    document.querySelectorAll('.filter-pills .pill').forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    
    currentCategory = pill.getAttribute('data-type');
    applyFilters();
}

function applyFilters() {
    filteredReleases = allReleases.filter(item => {
        // 1. Category Filter
        const type = item.type.toLowerCase();
        let matchesCategory = false;
        
        if (currentCategory === 'all') {
            matchesCategory = true;
        } else if (currentCategory === 'feature') {
            matchesCategory = type.includes('feature') || type.includes('beta') || type.includes('announcement');
        } else if (currentCategory === 'issue') {
            matchesCategory = type.includes('issue') || type.includes('bug') || type.includes('known');
        } else if (currentCategory === 'deprecation') {
            matchesCategory = type.includes('deprecation') || type.includes('deprecated') || type.includes('remove');
        } else if (currentCategory === 'other') {
            // Does not match feature, issue, or deprecation
            matchesCategory = !type.includes('feature') && !type.includes('beta') && !type.includes('announcement') &&
                              !type.includes('issue') && !type.includes('bug') && !type.includes('known') &&
                              !type.includes('deprecation') && !type.includes('deprecated') && !type.includes('remove');
        }
        
        // 2. Search Text Filter
        let matchesSearch = true;
        if (searchQuery) {
            const dateStr = item.date.toLowerCase();
            const textDesc = item.description_text.toLowerCase();
            const typeStr = item.type.toLowerCase();
            
            matchesSearch = dateStr.includes(searchQuery) || 
                            textDesc.includes(searchQuery) || 
                            typeStr.includes(searchQuery);
        }
        
        return matchesCategory && matchesSearch;
    });
    
    renderFeed();
}

// --- Render Timeline Feed ---
function renderFeed() {
    elements.feedContainer.innerHTML = '';
    
    if (filteredReleases.length === 0) {
        showState('empty');
        return;
    }
    
    showState('data');
    
    filteredReleases.forEach((item, idx) => {
        const typeClass = getCategoryClass(item.type);
        const badgeClass = getBadgeClass(item.type);
        
        const card = document.createElement('article');
        card.className = `release-card type-${typeClass}`;
        
        card.innerHTML = `
            <div class="card-header">
                <div class="card-date-area">
                    <i data-lucide="calendar"></i>
                    <span>${item.date}</span>
                </div>
                <span class="badge ${badgeClass}">${item.type}</span>
            </div>
            
            <div class="card-body">
                ${item.description_html}
            </div>
            
            <div class="card-footer">
                ${item.link ? `
                    <a href="${item.link}" target="_blank" rel="noopener" class="btn-card-link">
                        <i data-lucide="external-link"></i>
                        <span>docs.cloud.google.com</span>
                    </a>
                ` : '<span></span>'}
                
                <button class="btn btn-tweet-sm btn-tweet-trigger" data-index="${idx}">
                    <i data-lucide="twitter"></i>
                    <span>Tweet This</span>
                </button>
            </div>
        `;
        
        elements.feedContainer.appendChild(card);
    });
    
    // Attach event listeners to Tweet triggers
    document.querySelectorAll('.btn-tweet-trigger').forEach(button => {
        button.addEventListener('click', (e) => {
            const index = parseInt(button.getAttribute('data-index'));
            openTweetModal(filteredReleases[index]);
        });
    });
    
    // Render Lucide icons
    lucide.createIcons();
}

function getCategoryClass(type) {
    const t = type.toLowerCase();
    if (t.includes('feature') || t.includes('beta') || t.includes('announcement')) return 'feature';
    if (t.includes('issue') || t.includes('bug') || t.includes('known')) return 'issue';
    if (t.includes('deprecation') || t.includes('deprecated') || t.includes('remove')) return 'deprecation';
    return 'other';
}

function getBadgeClass(type) {
    const cat = getCategoryClass(type);
    if (cat === 'feature') return 'badge-feature';
    if (cat === 'issue') return 'badge-issue';
    if (cat === 'deprecation') return 'badge-deprecation';
    return 'badge-other';
}

// --- Tweet Character & Link Utilities ---
// Twitter counts any URL as exactly 23 characters under its t.co shortener.
function getTweetLength(text) {
    const urlRegex = /https?:\/\/[^\s]+/g;
    let length = text.length;
    const urls = text.match(urlRegex) || [];
    for (const url of urls) {
        length = length - url.length + 23;
    }
    return length;
}

// Prepare beautiful pre-composed tweets that fit Twitter's limit
function composeDefaultTweet(item) {
    const hashtags = "#BigQuery #GoogleCloud";
    const emoji = getEmojiForType(item.type);
    const datePrefix = `📢 BigQuery Update (${item.date})`;
    const typeLabel = `[${item.type}]`;
    const link = item.link || "https://cloud.google.com/bigquery";
    
    // Basic structure:
    // "📢 BigQuery Update (June 15, 2026) - [Feature]: Description #BigQuery #GoogleCloud Link"
    const staticTextLength = getTweetLength(`${datePrefix} - ${typeLabel}:  ${hashtags} ${link}`);
    const availableDescLength = 280 - staticTextLength;
    
    let description = item.description_text;
    if (description.length > availableDescLength) {
        description = description.substring(0, availableDescLength - 3) + "...";
    }
    
    return `${datePrefix} - ${typeLabel}: ${description}\n\n${hashtags}\n${link}`;
}

function getEmojiForType(type) {
    const t = type.toLowerCase();
    if (t.includes('feature') || t.includes('beta')) return '🚀';
    if (t.includes('issue') || t.includes('bug')) return '⚠️';
    if (t.includes('deprecation')) return '🛑';
    return '📢';
}

// --- Tweet Composer Modal Actions ---
function openTweetModal(item) {
    selectedRelease = item;
    
    const draftText = composeDefaultTweet(item);
    elements.tweetTextarea.value = draftText;
    
    // Set time in preview
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const dateStr = now.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
    elements.tweetTimeStamp.innerText = `${timeStr} · ${dateStr} · Cloud Release Pulse`;
    
    updateTweetComposerState(draftText);
    
    // Show Modal
    elements.tweetModal.style.display = 'flex';
    elements.tweetTextarea.focus();
    
    // Adjust height
    elements.tweetTextarea.style.height = 'auto';
    elements.tweetTextarea.style.height = `${elements.tweetTextarea.scrollHeight}px`;
}

function closeModal() {
    elements.tweetModal.style.display = 'none';
    selectedRelease = null;
}

function handleTweetInput(e) {
    updateTweetComposerState(e.target.value);
}

function updateTweetComposerState(text) {
    const tweetLength = getTweetLength(text);
    const remaining = 280 - tweetLength;
    
    elements.charCountText.innerText = remaining;
    
    // Calculate progress circle
    const percentage = Math.min((tweetLength / 280) * 100, 100);
    const offset = RING_CIRCUMFERENCE - (percentage / 100) * RING_CIRCUMFERENCE;
    elements.charProgressRing.style.strokeDashoffset = offset;
    
    // Update progress ring and text colors depending on length
    if (remaining < 0) {
        elements.charProgressRing.style.stroke = '#f43f5e'; // Red
        elements.charCountText.style.color = '#f43f5e';
        elements.modalSubmitBtn.disabled = true;
        elements.modalSubmitBtn.style.opacity = '0.5';
        elements.modalSubmitBtn.style.cursor = 'not-allowed';
    } else if (remaining <= 20) {
        elements.charProgressRing.style.stroke = '#f59e0b'; // Amber warning
        elements.charCountText.style.color = '#f59e0b';
        elements.modalSubmitBtn.disabled = false;
        elements.modalSubmitBtn.style.opacity = '1';
        elements.modalSubmitBtn.style.cursor = 'pointer';
    } else {
        elements.charProgressRing.style.stroke = '#1d9bf0'; // X Blue
        elements.charCountText.style.color = 'var(--text-secondary)';
        elements.modalSubmitBtn.disabled = false;
        elements.modalSubmitBtn.style.opacity = '1';
        elements.modalSubmitBtn.style.cursor = 'pointer';
    }
    
    // Update Preview Text (parse hashtags and links for visual flavor)
    elements.tweetPreviewText.innerHTML = formatTweetPreview(text);
}

function formatTweetPreview(text) {
    // Escaping HTML
    let escaped = text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
        
    // Formatting Hashtags: #Tag
    escaped = escaped.replace(/(#[a-zA-Z0-9_]+)/g, '<span class="hashtag">$1</span>');
    
    // Formatting Links: http://link
    escaped = escaped.replace(/(https?:\/\/[^\s]+)/g, '<span class="link">$1</span>');
    
    return escaped;
}

function postTweet() {
    const text = elements.tweetTextarea.value;
    const tweetLength = getTweetLength(text);
    
    if (tweetLength > 280) {
        showToast('Tweet exceeds 280 character limit!', 'error');
        return;
    }
    
    const xShareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(xShareUrl, '_blank', 'noopener,noreferrer');
    
    closeModal();
    showToast('Redirected to X / Twitter');
}

// --- Toast Notification Actions ---
let toastTimeout = null;
function showToast(message, type = 'success') {
    if (toastTimeout) clearTimeout(toastTimeout);
    
    elements.toastMessage.innerText = message;
    elements.toast.style.display = 'block';
    
    const toastIcon = document.getElementById('toast-icon');
    if (type === 'error') {
        elements.toast.style.borderColor = 'rgba(244, 63, 94, 0.3)';
        elements.toast.style.boxShadow = '0 10px 30px rgba(0, 0, 0, 0.4), 0 0 20px rgba(244, 63, 94, 0.1)';
        toastIcon.style.color = 'var(--color-issue)';
        toastIcon.setAttribute('data-lucide', 'alert-triangle');
    } else {
        elements.toast.style.borderColor = 'rgba(16, 185, 129, 0.25)';
        elements.toast.style.boxShadow = '0 10px 30px rgba(0, 0, 0, 0.4), 0 0 20px rgba(16, 185, 129, 0.1)';
        toastIcon.style.color = 'var(--color-feature)';
        toastIcon.setAttribute('data-lucide', 'check-circle-2');
    }
    
    lucide.createIcons();
    
    toastTimeout = setTimeout(() => {
        elements.toast.style.display = 'none';
    }, 4000);
}
