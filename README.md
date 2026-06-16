# BigQuery Release Pulse 🚀

A premium, modern web application built using Python Flask and plain vanilla HTML, CSS, and JavaScript that tracks Google Cloud BigQuery Release Notes, provides search/filter features, and lets you compose and preview Tweets directly from the UI.

## Features

- **Real-time Synchronization**: Fetches live XML feeds from `docs.cloud.google.com`.
- **Intelligent Caching**: In-memory caching (15 mins) ensures near-instant page loads. Bypassed automatically when clicking the refresh button (`force_refresh=true`).
- **Dashboard Stats**: Live indicators counting Features, Issues, and Deprecations dynamically as they are parsed.
- **Search & Filters**:
  - Live filter-by-keyword on dates, titles, and descriptions.
  - Interactive filter pills (All, Features, Issues, Deprecations, Others).
- **Interactive Tweet Composer**:
  - Pre-composed updates based on release category (🚀 Features, ⚠️ Issues, 🛑 Deprecations).
  - **Auto-truncation** logic that intelligently trims descriptions to fit within the 280-character limit while keeping the hashtags and URL intact.
  - **Link-accurate Character Counting**: Counts URLs as exactly 23 characters (conforming to X's `t.co` shortening mechanism).
  - **Live Twitter-like Preview Card**: Live-updates as you edit, complete with highlighted hashtags and links.
- **Responsive Premium Styling**: Gorgeous dark theme using HSL slate-blues, background orb glow animations, glassmorphic layouts, glowing card borders, and smooth micro-animations.

---

## Directory Structure

```
bq-releases-notes/
├── app.py                  # Flask Web Server, Caching, and BeautifulSoup Feed Parser
├── templates/
│   └── index.html          # Main HTML structure with Modal and toast layout
├── static/
│   ├── css/
│   │   └── style.css       # Custom premium dark CSS with animations
│   └── js/
│       └── app.js          # Dynamic feed rendering, filters, and Tweet composer logic
└── README.md               # Documentation
```

---

## Running the Application

### 1. Requirements

Ensure you have Python installed with `flask` and `beautifulsoup4` packages:

```bash
pip install flask beautifulsoup4
```

### 2. Start the Server

Run the Flask application:

```bash
python app.py
```

### 3. Open in Browser

Open your browser and navigate to:
👉 **[http://127.0.0.1:5000](http://127.0.0.1:5000)**

---

## Technical Highlights

### Feed Parsing
The application doesn't just print raw HTML. It parses the feed's inner HTML, separating groups of `<h3>` types (like `Feature`, `Issue`, `Deprecation`) and associates them with their sibling paragraphs or lists. This allows itemized tracking and individual action triggers (like tweeting a single bug fix rather than the whole day's release log).

### X / Twitter Character Counting
Under X / Twitter's rules, any web link is counted as exactly 23 characters. `app.js` implements a custom string length utility that parses links using regex and adjusts the character count, matching the real Twitter composer exactly.
