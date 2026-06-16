import os
import time
import urllib.request
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, request
from bs4 import BeautifulSoup

app = Flask(__name__)

# Simple in-memory cache
CACHE_DURATION = 900  # 15 minutes in seconds
cache = {
    "data": None,
    "last_fetched": 0
}

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
namespaces = {'atom': 'http://www.w3.org/2005/Atom'}

def fetch_and_parse_feed():
    try:
        # User-agent header to avoid getting blocked (just in case)
        req = urllib.request.Request(
            FEED_URL,
            headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'}
        )
        with urllib.request.urlopen(req, timeout=10) as response:
            xml_data = response.read()
            
        root = ET.fromstring(xml_data)
        entries = root.findall('atom:entry', namespaces)
        
        parsed_items = []
        
        for entry in entries:
            entry_title = entry.find('atom:title', namespaces)
            date_str = entry_title.text.strip() if entry_title is not None else "Unknown Date"
            
            entry_updated = entry.find('atom:updated', namespaces)
            updated_str = entry_updated.text.strip() if entry_updated is not None else ""
            
            entry_link_elem = entry.find('atom:link', namespaces)
            link = entry_link_elem.attrib.get('href') if entry_link_elem is not None else ""
            
            content_elem = entry.find('atom:content', namespaces)
            if content_elem is None or not content_elem.text:
                continue
                
            soup = BeautifulSoup(content_elem.text, 'html.parser')
            
            current_h3 = None
            current_content_parts = []
            
            # Helper to save an item group
            def save_group(h3_elem, parts):
                h3_text = h3_elem.text.strip()
                # Clean up html description
                html_desc = "".join(str(e) for e in parts).strip()
                # Clean up text description
                text_desc = "".join(e.get_text() if hasattr(e, 'get_text') else str(e) for e in parts).strip()
                
                # Try to clean up double spaces and newlines
                text_desc = " ".join(text_desc.split())
                
                # Check for empty description
                if not text_desc:
                    return
                
                parsed_items.append({
                    'date': date_str,
                    'updated': updated_str,
                    'link': link,
                    'type': h3_text,
                    'description_html': html_desc,
                    'description_text': text_desc
                })
            
            for element in soup.contents:
                if element.name == 'h3':
                    if current_h3:
                        save_group(current_h3, current_content_parts)
                    current_h3 = element
                    current_content_parts = []
                elif current_h3:
                    current_content_parts.append(element)
                    
            if current_h3:
                save_group(current_h3, current_content_parts)
                
        return parsed_items, None
    except Exception as e:
        import traceback
        error_msg = f"Failed to fetch or parse release notes: {str(e)}"
        print(error_msg)
        traceback.print_exc()
        return None, error_msg

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    force_refresh = request.args.get('force_refresh', 'false').lower() == 'true'
    current_time = time.time()
    
    # Check if cache is valid and not forced to refresh
    if cache["data"] is not None and not force_refresh and (current_time - cache["last_fetched"] < CACHE_DURATION):
        return jsonify({
            "success": True,
            "source": "cache",
            "last_fetched": cache["last_fetched"],
            "releases": cache["data"]
        })
        
    releases, error = fetch_and_parse_feed()
    if error:
        # If fetch fails but we have cached data, return the stale cache instead of an error
        if cache["data"] is not None:
            return jsonify({
                "success": True,
                "source": "stale_cache_after_error",
                "last_fetched": cache["last_fetched"],
                "releases": cache["data"],
                "warning": error
            })
        return jsonify({
            "success": False,
            "error": error
        }), 500
        
    cache["data"] = releases
    cache["last_fetched"] = current_time
    
    return jsonify({
        "success": True,
        "source": "network",
        "last_fetched": current_time,
        "releases": releases
    })

if __name__ == '__main__':
    app.run(debug=True, host='127.0.0.1', port=5000)
