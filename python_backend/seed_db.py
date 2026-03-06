import json
import os
import config
from supabase import create_client, Client

def get_supabase() -> Client:
    if not config.SUPABASE_URL or not config.SUPABASE_SERVICE_ROLE_KEY:
        raise ValueError("Missing Supabase credentials")
    return create_client(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY)

def seed_outlets(sb: Client):
    outlets = [
        {"name": "Reuters", "domains": ["reuters.com", "reuters.co.uk"], "ownership_type": "independent", "owner_name": "Thomson Reuters", "owner_description": "Publicly traded, London-based", "funding_source": "Commercial", "country": "UK", "known_bias": "Factual reporting", "editorial_independence": "High", "color": "#16a34a"},
        {"name": "AP News", "domains": ["apnews.com"], "ownership_type": "independent", "owner_name": "Associated Press", "owner_description": "Non-profit news cooperative", "funding_source": "Member subscriptions", "country": "US", "known_bias": "Factual reporting", "editorial_independence": "High", "color": "#16a34a"},
        {"name": "AFP", "domains": ["afp.com"], "ownership_type": "independent", "owner_name": "Agence France-Presse", "owner_description": "Global news agency", "funding_source": "Commercial and state subs", "country": "France", "known_bias": "Factual reporting", "editorial_independence": "High", "color": "#16a34a"},
        {"name": "BBC", "domains": ["bbc.com", "bbc.co.uk"], "ownership_type": "western_public", "owner_name": "British Broadcasting Corporation", "owner_description": "UK public broadcaster", "funding_source": "License fee", "country": "UK", "known_bias": "Centrist", "editorial_independence": "High", "color": "#60a5fa"},
        {"name": "CNN", "domains": ["cnn.com"], "ownership_type": "western_corporate", "owner_name": "Warner Bros. Discovery", "owner_description": "US media conglomerate", "funding_source": "Commercial", "country": "US", "known_bias": "Liberal leaning", "editorial_independence": "High", "color": "#3b82f6"},
        {"name": "Fox News", "domains": ["foxnews.com"], "ownership_type": "western_corporate", "owner_name": "Fox Corporation", "owner_description": "Murdoch family controlled", "funding_source": "Commercial", "country": "US", "known_bias": "Conservative leaning", "editorial_independence": "High", "color": "#3b82f6"},
        {"name": "MSNBC", "domains": ["msnbc.com"], "ownership_type": "western_corporate", "owner_name": "NBCUniversal", "owner_description": "Comcast subsidiary", "funding_source": "Commercial", "country": "US", "known_bias": "Liberal leaning", "editorial_independence": "High", "color": "#3b82f6"},
        {"name": "NYT", "domains": ["nytimes.com"], "ownership_type": "western_corporate", "owner_name": "The New York Times Company", "owner_description": "Publicly traded", "funding_source": "Subscriptions, Ads", "country": "US", "known_bias": "Liberal leaning", "editorial_independence": "High", "color": "#3b82f6"},
        {"name": "Washington Post", "domains": ["washingtonpost.com"], "ownership_type": "western_corporate", "owner_name": "Nash Holdings", "owner_description": "Owned by Jeff Bezos", "funding_source": "Subscriptions, Ads", "country": "US", "known_bias": "Liberal leaning", "editorial_independence": "High", "color": "#3b82f6"},
        {"name": "Guardian", "domains": ["theguardian.com"], "ownership_type": "independent", "owner_name": "Scott Trust", "owner_description": "Independent UK trust", "funding_source": "Reader subs, Ads", "country": "UK", "known_bias": "Liberal leaning", "editorial_independence": "High", "color": "#16a34a"},
        {"name": "Financial Times", "domains": ["ft.com"], "ownership_type": "western_corporate", "owner_name": "Nikkei Inc.", "owner_description": "Japanese media conglomerate", "funding_source": "Subscriptions", "country": "UK", "known_bias": "Centrist", "editorial_independence": "High", "color": "#3b82f6"},
        {"name": "Bloomberg", "domains": ["bloomberg.com"], "ownership_type": "independent", "owner_name": "Bloomberg LP", "owner_description": "Owned by Michael Bloomberg", "funding_source": "Commercial", "country": "US", "known_bias": "Centrist", "editorial_independence": "High", "color": "#16a34a"},
        {"name": "Al Jazeera", "domains": ["aljazeera.com", "aljazeera.net"], "ownership_type": "qatari_state", "owner_name": "Al Jazeera Media Network", "owner_description": "Funded by Qatar government", "funding_source": "State budget", "country": "Qatar", "known_bias": "Pro-Qatar foreign policy", "editorial_independence": "Low/Medium", "color": "#f97316"},
        {"name": "Al Arabiya", "domains": ["alarabiya.net"], "ownership_type": "saudi_aligned", "owner_name": "MBC Group", "owner_description": "Owned by Saudi-controlled MBC Group", "funding_source": "Commercial/State", "country": "UAE/Saudi", "known_bias": "Pro-Saudi foreign policy", "editorial_independence": "Low", "color": "#eab308"},
        {"name": "Middle East Eye", "domains": ["middleeasteye.net"], "ownership_type": "qatari_state", "owner_name": "Middle East Eye Ltd", "owner_description": "Widely reported to be Qatari funded", "funding_source": "Unknown", "country": "UK", "known_bias": "Pro-Qatar, pro-Muslim Brotherhood", "editorial_independence": "Low", "color": "#f97316"},
        {"name": "Press TV", "domains": ["presstv.ir"], "ownership_type": "iranian_state", "owner_name": "IRIB", "owner_description": "Directly controlled by Supreme Leader's office", "funding_source": "State budget", "country": "Iran", "known_bias": "Iranian state propaganda", "editorial_independence": "None", "color": "#22c55e"},
        {"name": "IRNA", "domains": ["irna.ir"], "ownership_type": "iranian_state", "owner_name": "Ministry of Culture and Islamic Guidance", "owner_description": "Official Iranian state news agency", "funding_source": "State budget", "country": "Iran", "known_bias": "Iranian state propaganda", "editorial_independence": "None", "color": "#22c55e"},
        {"name": "Fars News", "domains": ["farsnews.ir"], "ownership_type": "iranian_state", "owner_name": "IRGC", "owner_description": "Linked to IRGC", "funding_source": "State budget", "country": "Iran", "known_bias": "IRGC propaganda", "editorial_independence": "None", "color": "#22c55e"},
        {"name": "Tasnim", "domains": ["tasnimnews.com"], "ownership_type": "iranian_state", "owner_name": "IRGC", "owner_description": "Linked to IRGC", "funding_source": "State budget", "country": "Iran", "known_bias": "IRGC propaganda", "editorial_independence": "None", "color": "#22c55e"},
        {"name": "Tehran Times", "domains": ["tehrantimes.com"], "ownership_type": "iranian_state", "owner_name": "Islamic Ideology Dissemination Organization", "owner_description": "State-linked english paper", "funding_source": "State budget", "country": "Iran", "known_bias": "Iranian state propaganda", "editorial_independence": "None", "color": "#22c55e"},
        {"name": "Al Mayadeen", "domains": ["almayadeen.net"], "ownership_type": "iranian_aligned", "owner_name": "Unknown", "owner_description": "Lebanese outlet, close ties to Hezbollah/Iran", "funding_source": "Unknown", "country": "Lebanon", "known_bias": "Pro-Hezbollah, Anti-Israel", "editorial_independence": "Low", "color": "#4ade80"},
        {"name": "Al Manar", "domains": ["almanar.com.lb"], "ownership_type": "iranian_aligned", "owner_name": "Hezbollah", "owner_description": "Official organ of Hezbollah", "funding_source": "Hezbollah", "country": "Lebanon", "known_bias": "Hezbollah propaganda", "editorial_independence": "None", "color": "#4ade80"},
        {"name": "RT", "domains": ["rt.com"], "ownership_type": "russian_state", "owner_name": "ANO TV-Novosti", "owner_description": "Funded by Russian government", "funding_source": "State budget", "country": "Russia", "known_bias": "Russian state propaganda", "editorial_independence": "None", "color": "#ef4444"},
        {"name": "TASS", "domains": ["tass.com", "tass.ru"], "ownership_type": "russian_state", "owner_name": "Russian Government", "owner_description": "State news agency", "funding_source": "State budget", "country": "Russia", "known_bias": "Russian state propaganda", "editorial_independence": "None", "color": "#ef4444"},
        {"name": "Sputnik", "domains": ["sputniknews.com"], "ownership_type": "russian_state", "owner_name": "Rossiya Segodnya", "owner_description": "State-owned news agency", "funding_source": "State budget", "country": "Russia", "known_bias": "Russian state propaganda", "editorial_independence": "None", "color": "#ef4444"},
        {"name": "CGTN", "domains": ["cgtn.com"], "ownership_type": "chinese_state", "owner_name": "China Media Group", "owner_description": "Chinese Communist Party via CMG", "funding_source": "State budget", "country": "China", "known_bias": "CCP propaganda", "editorial_independence": "None", "color": "#dc2626"},
        {"name": "Xinhua", "domains": ["xinhuanet.com"], "ownership_type": "chinese_state", "owner_name": "State Council of PRC", "owner_description": "Official state press agency", "funding_source": "State budget", "country": "China", "known_bias": "CCP propaganda", "editorial_independence": "None", "color": "#dc2626"},
        {"name": "Global Times", "domains": ["globaltimes.cn"], "ownership_type": "chinese_state", "owner_name": "People's Daily", "owner_description": "CCP flagship newspaper", "funding_source": "State budget", "country": "China", "known_bias": "Hyper-nationalist CCP", "editorial_independence": "None", "color": "#dc2626"},
        {"name": "Haaretz", "domains": ["haaretz.com", "haaretz.co.il"], "ownership_type": "israeli_aligned", "owner_name": "Haaretz Group", "owner_description": "Israeli, partly owned by Schocken family", "funding_source": "Commercial", "country": "Israel", "known_bias": "Liberal, critical of government", "editorial_independence": "High", "color": "#818cf8"},
        {"name": "Jerusalem Post", "domains": ["jpost.com"], "ownership_type": "israeli_aligned", "owner_name": "Jerusalem Post Group", "owner_description": "Owned by Eli Azur", "funding_source": "Commercial", "country": "Israel", "known_bias": "Center-right leaning", "editorial_independence": "High", "color": "#818cf8"},
        {"name": "Times of Israel", "domains": ["timesofisrael.com"], "ownership_type": "israeli_aligned", "owner_name": "Seth Klarman", "owner_description": "Independent Israeli outlet", "funding_source": "Commercial", "country": "Israel", "known_bias": "Centrist", "editorial_independence": "High", "color": "#818cf8"},
        {"name": "Ynet", "domains": ["ynetnews.com", "ynet.co.il"], "ownership_type": "israeli_aligned", "owner_name": "Yedioth Ahronoth", "owner_description": "Commercial media group", "funding_source": "Commercial", "country": "Israel", "known_bias": "Centrist", "editorial_independence": "High", "color": "#818cf8"},
        {"name": "i24NEWS", "domains": ["i24news.tv"], "ownership_type": "israeli_aligned", "owner_name": "Patrick Drahi", "owner_description": "Commercial broadcaster", "funding_source": "Commercial", "country": "Israel", "known_bias": "Pro-Israel", "editorial_independence": "Medium", "color": "#818cf8"},
        {"name": "TRT World", "domains": ["trtworld.com"], "ownership_type": "turkish_state", "owner_name": "TRT", "owner_description": "Turkish public broadcaster", "funding_source": "State budget", "country": "Turkey", "known_bias": "Pro-Turkey foreign policy", "editorial_independence": "Low", "color": "#f59e0b"},
        {"name": "Daily Sabah", "domains": ["dailysabah.com"], "ownership_type": "turkish_state", "owner_name": "Turkuvaz Media Group", "owner_description": "Pro-government media", "funding_source": "Commercial", "country": "Turkey", "known_bias": "Pro-Erdogan", "editorial_independence": "Low", "color": "#f59e0b"},
        {"name": "Anadolu Agency", "domains": ["aa.com.tr"], "ownership_type": "turkish_state", "owner_name": "Turkish Government", "owner_description": "State-run news agency", "funding_source": "State budget", "country": "Turkey", "known_bias": "Turkish state narrative", "editorial_independence": "None", "color": "#f59e0b"},
        {"name": "Arab News", "domains": ["arabnews.com"], "ownership_type": "saudi_aligned", "owner_name": "SRMG", "owner_description": "Saudi Research and Media Group", "funding_source": "Commercial/State", "country": "Saudi Arabia", "known_bias": "Pro-Saudi", "editorial_independence": "Low", "color": "#eab308"},
        {"name": "The National", "domains": ["thenationalnews.com"], "ownership_type": "saudi_aligned", "owner_name": "International Media Investments", "owner_description": "UAE-based, government linked", "funding_source": "Commercial/State", "country": "UAE", "known_bias": "Pro-UAE foreign policy", "editorial_independence": "Low", "color": "#eab308"},
        {"name": "Gulf News", "domains": ["gulfnews.com"], "ownership_type": "saudi_aligned", "owner_name": "Al Nisr Publishing", "owner_description": "UAE-based", "funding_source": "Commercial", "country": "UAE", "known_bias": "Pro-UAE", "editorial_independence": "Medium", "color": "#eab308"},
        {"name": "France24", "domains": ["france24.com"], "ownership_type": "western_public", "owner_name": "France Médias Monde", "owner_description": "French state-owned", "funding_source": "State budget", "country": "France", "known_bias": "Centrist", "editorial_independence": "High", "color": "#60a5fa"},
        {"name": "DW", "domains": ["dw.com"], "ownership_type": "western_public", "owner_name": "Deutsche Welle", "owner_description": "German public broadcaster", "funding_source": "State budget", "country": "Germany", "known_bias": "Centrist", "editorial_independence": "High", "color": "#60a5fa"},
        {"name": "EuroNews", "domains": ["euronews.com"], "ownership_type": "western_public", "owner_name": "Alpac Capital", "owner_description": "European broadcaster", "funding_source": "Commercial/EU", "country": "France", "known_bias": "Centrist/Pro-EU", "editorial_independence": "High", "color": "#60a5fa"},
        {"name": "NHK", "domains": ["nhk.or.jp"], "ownership_type": "western_public", "owner_name": "Japan Broadcasting Corporation", "owner_description": "Japanese public broadcaster", "funding_source": "License fee", "country": "Japan", "known_bias": "Centrist", "editorial_independence": "High", "color": "#60a5fa"},
        {"name": "Times of India", "domains": ["timesofindia.indiatimes.com"], "ownership_type": "western_corporate", "owner_name": "The Times Group", "owner_description": "Indian conglomerate", "funding_source": "Commercial", "country": "India", "known_bias": "Centrist", "editorial_independence": "High", "color": "#3b82f6"},
        {"name": "SCMP", "domains": ["scmp.com"], "ownership_type": "chinese_state", "owner_name": "Alibaba Group", "owner_description": "Hong Kong based, owned by Alibaba", "funding_source": "Commercial", "country": "Hong Kong", "known_bias": "Increasingly pro-Beijing", "editorial_independence": "Medium/Low", "color": "#dc2626"},
    ]
    
    for outlet in outlets:
        try:
            sb.table("media_outlets").upsert(outlet, on_conflict="name").execute()
            # print(f"Upserted {outlet['name']}")
        except Exception as e:
            print(f"Error on {outlet['name']}: {e}")
    print("Outlets seeding completed.")

def seed_key_figures(sb: Client):
    json_path = os.path.join(os.path.dirname(__file__), "..", "iran_usa_israel_war_key_figures.json")
    with open(json_path, 'r', encoding='utf-8') as f:
        data = json.load(f)
        
    figures = []
    
    # Traverse sides
    for side_key, side_data in data.get("sides", {}).items():
        if isinstance(side_data, list):
            for p in side_data:
                figures.append({
                    "name": p.get("name"),
                    "role": p.get("role"),
                    "country": side_key,
                    "side": side_key,
                    "bio": p.get("significance"),
                    "image_url": p.get("image_url"),
                    "relevance": p.get("status")
                })
        elif isinstance(side_data, dict):
            for cat_key, cat_data in side_data.items():
                if cat_key == "description": continue
                if isinstance(cat_data, list):
                    for p in cat_data:
                        figures.append({
                            "name": p.get("name"),
                            "role": p.get("role"),
                            "country": cat_key,
                            "side": side_key,
                            "bio": p.get("significance"),
                            "image_url": p.get("image_url"),
                            "relevance": p.get("status")
                        })
    
    for fig in figures:
        try:
            # We dont have unique constraint on name in key_figures, so just insert
            sb.table("key_figures").insert(fig).execute()
        except Exception as e:
            pass
    print("Key figures seeding completed.")

if __name__ == "__main__":
    sb = get_supabase()
    print("Seeding outlets...")
    seed_outlets(sb)
    print("Seeding key figures...")
    seed_key_figures(sb)
    print("Done")
